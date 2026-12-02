import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import { parsePoChecklistCsv } from "../src/domain/import/poChecklistCsv.ts";
import { data, startTestServer, type Client, type TestServer } from "./helpers.ts";

const fixture = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "fixtures", "po-checklist.csv"), "utf8");

describe("PO checklist CSV import", () => {
  let server: TestServer;
  let daniel: Client;

  before(async () => {
    server = await startTestServer();
    daniel = await server.client("daniel");
  });
  after(() => server.close());

  it("parses the Camiguin PO template into scopes and tasks", () => {
    const parsed = parsePoChecklistCsv(fixture);
    assert.ok(parsed.taskCount > 50);
    assert.ok(parsed.sections.some((s) => s.title === "DASHBOARD"));
    assert.ok(parsed.sections.some((s) => s.title === "COMPOSE"));
    assert.ok(parsed.sections.some((s) => /revision/i.test(s.title) && s.kind === "revision"));
    const dashboard = parsed.sections.find((s) => s.title === "DASHBOARD")!;
    assert.ok(dashboard.tasks.some((t) => /Document Processed/i.test(t.title) && t.status === "done_for_production"));
    const onHold = parsed.sections.flatMap((s) => s.tasks).find((t) => /Restrict Comment Visibility/i.test(t.title));
    assert.equal(onHold?.status, "on_hold");
    const docProcessed = parsed.sections.flatMap((s) => s.tasks).find((t) => /Document Processed/i.test(t.title));
    assert.equal(docProcessed?.backendAssigned, "Griffin");
    assert.equal(docProcessed?.backendStatus, "done");
    assert.equal(docProcessed?.frontendAssigned, "Abby");
    assert.equal(docProcessed?.frontendStatus, "done");
  });

  it("creates a project from the CSV", async () => {
    const project = data(
      await daniel.post("/projects/import-csv", {
        name: "Camiguin CRMS PO Checklist",
        description: "Imported from PO CSV",
        csv: fixture,
      }),
    );
    assert.equal(project.name, "Camiguin CRMS PO Checklist");
    const sections = data(await daniel.get(`/projects/${project.uuid}/sections`));
    const tasks = data(await daniel.get(`/projects/${project.uuid}/tasks`));
    assert.ok(sections.length >= 8);
    assert.ok(tasks.length > 50);
    assert.ok(sections.some((s: { title: string; kind: string }) => s.title === "DASHBOARD" && s.kind === "scope"));
    assert.ok(!sections.some((s: { title: string }) => s.title === "General"));
    const doc = tasks.find((t: { title: string }) => /Document Processed/i.test(t.title));
    assert.equal(doc?.backend?.assigned, "Griffin");
    assert.equal(doc?.backend?.status, "done");
    assert.equal(doc?.frontend?.assigned, "Abby");
    assert.equal(doc?.frontend?.status, "done");
  });

  it("rejects CSV without the template columns", async () => {
    const r = await daniel.post("/projects/import-csv", { name: "Bad file", csv: "a,b\n1,2\n" });
    assert.equal(r.status, 422);
  });
});
