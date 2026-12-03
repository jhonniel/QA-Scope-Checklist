import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { data, errorCode, PROJECTS, startTestServer, type Client, type TestServer } from "./helpers.ts";

describe("custom task remarks", () => {
  let server: TestServer;
  let maya: Client;
  let daniel: Client;

  before(async () => {
    server = await startTestServer();
    [maya, daniel] = await Promise.all([server.client("maya"), server.client("daniel")]);
  });
  after(() => server.close());

  it("lists built-in remarks for any signed-in user", async () => {
    const remarks = data(await daniel.get("/task-remarks"));
    assert.ok(remarks.some((r: { code: string; isSystem: boolean }) => r.code === "for_qa" && r.isSystem));
    const guest = await server.client();
    assert.equal((await guest.get("/task-remarks")).status, 401);
  });

  it("lets only administrators create and delete custom remarks", async () => {
    assert.equal(errorCode(await daniel.post("/admin/task-remarks", { label: "Waiting on LGU" })), "forbidden");

    const created = data(await maya.post("/admin/task-remarks", { label: "Waiting on LGU", color: "#4a6fa5" }));
    assert.equal(created.isSystem, false);
    assert.equal(created.label, "Waiting on LGU");
    assert.match(created.code, /^c_waiting_on_lgu/);
    assert.equal(created.color, "#4a6fa5");
    assert.ok(created.uuid);

    const listed = data(await daniel.get("/task-remarks"));
    assert.ok(listed.some((r: { code: string }) => r.code === created.code));

    const tasks = data(await daniel.get(`/projects/${PROJECTS.portal}/tasks`));
    const taskUuid = tasks[0].uuid;
    const updated = data(await daniel.patch(`/tasks/${taskUuid}`, { status: created.code }));
    assert.equal(updated.status, created.code);

    assert.equal(errorCode(await maya.delete(`/admin/task-remarks/${created.uuid}`)), "conflict");

    data(await daniel.patch(`/tasks/${taskUuid}`, { status: "for_qa" }));
    assert.equal((await maya.delete(`/admin/task-remarks/${created.uuid}`)).status, 200);
    assert.ok(!data(await daniel.get("/task-remarks")).some((r: { code: string }) => r.code === created.code));
  });

  it("rejects unknown remark codes on task update", async () => {
    const tasks = data(await daniel.get(`/projects/${PROJECTS.portal}/tasks`));
    assert.equal(errorCode(await daniel.patch(`/tasks/${tasks[0].uuid}`, { status: "c_does_not_exist" })), "validation_failed");
  });

  it("restores a soft-deleted remark when the same label is added again", async () => {
    const created = data(await maya.post("/admin/task-remarks", { label: "Re-test", color: "#842029" }));
    assert.equal(created.code, "c_re_test");
    assert.equal((await maya.delete(`/admin/task-remarks/${created.uuid}`)).status, 200);

    const restored = data(await maya.post("/admin/task-remarks", { label: "Re-test", color: "#2a4fd6" }));
    assert.equal(restored.uuid, created.uuid);
    assert.equal(restored.code, "c_re_test");
    assert.equal(restored.color, "#2a4fd6");
    assert.ok(data(await daniel.get("/task-remarks")).some((r: { code: string }) => r.code === "c_re_test"));

    assert.equal(errorCode(await maya.post("/admin/task-remarks", { label: "Re-test" })), "conflict");
  });
});
