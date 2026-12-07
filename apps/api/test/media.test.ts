import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { data, PROJECTS, startTestServer, USERS, type Client, type TestServer } from "./helpers.ts";

describe("task media attachments", () => {
  let server: TestServer;
  let daniel: Client;
  let jonas: Client;
  let mediaRoot: string;

  before(async () => {
    mediaRoot = await mkdtemp(join(tmpdir(), "scope-media-"));
    server = await startTestServer({ media: { driver: "local", root: mediaRoot, spaces: null } });
    [daniel, jonas] = await Promise.all([server.client("daniel"), server.client("jonas")]);
  });
  after(async () => {
    await server.close();
    await rm(mediaRoot, { recursive: true, force: true });
  });

  it("uploads an image in chunks, streams it back, and deletes it", async () => {
    const project = data(await daniel.post("/projects", { name: "Media Lab" }));
    const sections = data(await daniel.get(`/projects/${project.uuid}/sections`));
    const task = data(await daniel.post(`/projects/${project.uuid}/tasks`, { sectionUuid: sections[0].uuid, title: "Screenshot evidence" }));

    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9, ...Buffer.alloc(900, 1)]);
    const initiated = await daniel.post(`/tasks/${task.uuid}/attachments/uploads`, {
      fileName: "proof.jpg",
      contentType: "image/jpeg",
      sizeBytes: bytes.length,
      chunkSize: 256 * 1024,
    });
    assert.equal(initiated.status, 201);
    const session = data(initiated);
    assert.equal(session.chunkCount, 1);
    assert.deepEqual(session.missingChunks, [0]);

    const chunk = await daniel.call("PUT", `/tasks/${task.uuid}/attachments/uploads/${session.uuid}/chunks/0`, bytes, {
      "Content-Type": "application/octet-stream",
    });
    assert.equal(chunk.status, 200);
    assert.deepEqual(data(chunk).missingChunks, []);

    const completed = await daniel.post(`/tasks/${task.uuid}/attachments/uploads/${session.uuid}/complete`);
    assert.equal(completed.status, 201);
    const attachment = data(completed);
    assert.equal(attachment.kind, "image");
    assert.equal(attachment.fileName, "proof.jpg");
    assert.equal(attachment.uploadedBy.uuid, USERS.daniel.uuid);
    assert.equal(attachment.url, `/attachments/${attachment.uuid}/content`);

    const listed = data(await daniel.get(`/projects/${project.uuid}/tasks`));
    const stored = listed.find((t: { uuid: string }) => t.uuid === task.uuid);
    assert.equal(stored.attachments.length, 1);

    const content = await daniel.call("GET", `/attachments/${attachment.uuid}/content`);
    assert.equal(content.status, 200);
    assert.equal(content.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(Buffer.from(content.raw), bytes);

    assert.equal((await daniel.delete(`/tasks/${task.uuid}/attachments/${attachment.uuid}`)).status, 200);
    const after = data(await daniel.get(`/projects/${project.uuid}/tasks`)).find((t: { uuid: string }) => t.uuid === task.uuid);
    assert.equal(after.attachments.length, 0);

    const activity = data(await daniel.get(`/activity?project=${project.uuid}&type=tasks&page=1&perPage=20`));
    assert.ok(activity.some((a: { action: string }) => a.action === "task.attachment_added"));
    assert.ok(activity.some((a: { action: string }) => a.action === "task.attachment_deleted"));
  });

  it("blocks viewers from uploading", async () => {
    const tasks = data(await daniel.get(`/projects/${PROJECTS.portal}/tasks`));
    const taskUuid = tasks[0].uuid;
    const denied = await jonas.post(`/tasks/${taskUuid}/attachments/uploads`, {
      fileName: "nope.jpg",
      contentType: "image/jpeg",
      sizeBytes: 12,
    });
    assert.equal(denied.status, 403);
  });
});
