import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readClientAccess } from "aws-studio/database/client-access";
import { createAccessRuntime, type AccessRow } from "aws-studio/database/access-runtime";

/**
 * The demo board's rules as written in prisma/contract.prisma, evaluated by the
 * same interpreter the /demo Lambdas use, over in-memory rows.
 */
const source = readFileSync(new URL("../prisma/contract.prisma", import.meta.url), "utf8");

const ME = { id: "6f1c1d1e-0000-4000-8000-000000000001" };
const PROJECT = "6f1c1d1e-0000-4000-8000-0000000000aa";
const PEER = "6f1c1d1e-0000-4000-8000-000000000002";

function runtimeFor(role: string | null, status = "ACTIVE") {
  const { policy, rows, settings, problems } = readClientAccess(source);
  assert.deepEqual(problems, [], "the application contract compiles");
  const member = { projectId: PROJECT, userId: PEER, role: "VIEWER", status: "ACTIVE" };
  const store: Record<string, AccessRow[]> = {
    User: [{ id: ME.id }, { id: PEER }],
    Project: [{ id: PROJECT, ownerId: ME.id, name: "Demo" }],
    ProjectMember: [member, ...(role ? [{ projectId: PROJECT, userId: ME.id, role, status }] : [])],
    Task: [
      { id: "t-open", projectId: PROJECT, title: "Open", status: "TODO", priority: "LOW", confidential: false },
      { id: "t-secret", projectId: PROJECT, title: "Secret", status: "TODO", priority: "HIGH", confidential: true },
    ],
  };
  const access = createAccessRuntime(policy, rows, settings, {
    find: async (model, where) =>
      (store[model] ?? []).filter((row) => Object.entries(where).every(([key, value]) => row[key] === value)),
  });
  const task = (id: string) => store.Task!.find((row) => row.id === id)!;
  return { access, task, member, project: store.Project![0]! };
}

test("an OWNER sees confidential tasks and may create, update and delete", async () => {
  const { access, task, project } = runtimeFor("OWNER");
  assert.equal(await access.visible("Task", task("t-secret"), ME), true);
  assert.equal(await access.can("Project", project, ME, "seeConfidential"), true);
  assert.equal(await access.can("Project", project, ME, "member"), true);
  assert.equal((await access.authorize("Task", "delete", task("t-open"), ME)).allowed, true);
  assert.equal((await access.authorize("Task", "create", { projectId: PROJECT, title: "New" }, ME, { title: "New" })).allowed, true);
});

test("a CONTRIBUTOR edits but cannot delete, and never sees confidential work", async () => {
  const { access, task } = runtimeFor("CONTRIBUTOR");
  assert.equal(await access.visible("Task", task("t-open"), ME), true);
  assert.equal(await access.visible("Task", task("t-secret"), ME), false, "the deny rule hides it");
  assert.equal((await access.authorize("Task", "update", task("t-open"), ME, { status: "IN_PROGRESS" })).allowed, true);
  assert.equal((await access.authorize("Task", "delete", task("t-open"), ME)).allowed, false);
});

test("a VIEWER only reads", async () => {
  const { access, task } = runtimeFor("VIEWER");
  assert.equal(await access.visible("Task", task("t-open"), ME), true);
  assert.equal((await access.authorize("Task", "update", task("t-open"), ME, { status: "DONE" })).allowed, false);
  assert.equal((await access.authorize("Task", "create", { projectId: PROJECT, title: "New" }, ME, { title: "New" })).allowed, false);
});

test("a suspended membership grants nothing, and server fields stay closed", async () => {
  const suspended = runtimeFor("OWNER", "SUSPENDED");
  assert.equal(await suspended.access.visible("Task", suspended.task("t-open"), ME), false);

  const { access, task } = runtimeFor("OWNER");
  assert.equal(await access.readable("Task", "internalNotes", task("t-open"), ME), false, "serverOnly");
  assert.equal((await access.authorize("Task", "update", task("t-open"), ME, { completedAt: "2026-01-01T00:00:00.000Z" })).allowed, false, "readonly");
});


test("direct Project ownership leaves demo-board and inherited membership access unchanged", async () => {
  for (const [role, status] of [[null, "ACTIVE"], ["OWNER", "SUSPENDED"]] as const) {
    const { access, task, member, project } = runtimeFor(role, status);
    assert.equal(await access.visible("Project", project, ME), true);
    assert.equal(await access.can("Project", project, ME, "member"), false);
    assert.equal(await access.visible("Task", task("t-open"), ME), false);
    assert.equal(await access.visible("Task", task("t-secret"), ME), false);
    assert.equal(await access.visible("ProjectMember", member, ME), false);
    assert.equal((await access.authorize("Task", "create", { projectId: PROJECT, title: "New" }, ME, { title: "New" })).allowed, false);
    assert.equal((await access.authorize("ProjectMember", "delete", member, ME)).allowed, false);
  }
});

test("an active role does not grant the Project owner commands", async () => {
  const { access, project } = runtimeFor("OWNER");
  const foreign = { ...project, ownerId: PEER };
  assert.equal(await access.visible("Project", foreign, ME), true);
  assert.equal((await access.authorize("Project", "update", foreign, ME, { archived: true }, "archiveOwnedProject")).allowed, false);
  assert.equal((await access.authorize("Project", "delete", foreign, ME, {}, "deleteOwnedProject")).allowed, false);
  assert.equal((await access.authorize("Project", "create", { ownerId: PEER, name: "New" }, ME, { name: "New" }, "createOwnedProject")).allowed, false);
});
