import { authenticated } from "aws-studio/runtime/auth";
import { databaseConnection } from "aws-studio/runtime/database";
import {
  getHttpMethod,
  jsonResponse,
  parseJsonBody,
} from "aws-studio/runtime/http";
import { getDatabase, type Database } from "@repo/database";
import {
  DemoBoardRequestSchema,
  type DemoBoardRequest,
  type DemoBoardResponse,
  type DemoTask,
} from "./contract";

/** The board is found by name among the caller's own projects. */
export const DEMO_PROJECT_NAME = "AWS Demo Board";

const SEED_TASKS = [
  { title: "Wire the demo Lambdas into the root route", status: "DONE", priority: "HIGH", confidential: false },
  { title: "Walk through the Access Graph in Studio", status: "IN_PROGRESS", priority: "URGENT", confidential: false },
  { title: "Show a role switch hiding confidential work", status: "TODO", priority: "MEDIUM", confidential: false },
  { title: "Fix the broken Lambda live with Sightline", status: "BLOCKED", priority: "HIGH", confidential: false },
  { title: "Customer pricing review", status: "TODO", priority: "URGENT", confidential: true, details: "Only OWNER and MANAGER hold seeConfidential." },
  { title: "Security incident retro", status: "IN_PROGRESS", priority: "HIGH", confidential: true, internalNotes: "serverOnly: never leaves the API." },
] as const;

/**
 * `GET /demo/board` reads the board through the Access Graph.
 * `POST /demo/board` resets it, or changes the caller's own membership so a
 * single user can demo every role.
 */
export const lambdaHandler = authenticated(async (event, session) => {
  const database = getDatabase(databaseConnection());
  const user = await database.users.findByCognitoSub(session.payload.sub);
  if (!user) return jsonResponse(404, { error: "No application user for this session." });

  const method = getHttpMethod(event);
  if (method === "GET") {
    return jsonResponse(200, await readBoard(database, user.id));
  }

  let request: DemoBoardRequest;
  try {
    request = DemoBoardRequestSchema.parse(parseJsonBody(event.body));
  } catch (error) {
    return jsonResponse(400, { error: error instanceof Error ? error.message : String(error) });
  }

  if (request.action === "reset") {
    await resetBoard(database, user.id);
  } else {
    const project = await findDemoProject(database, user.id);
    if (!project) return jsonResponse(404, { error: "Create the demo board first." });
    // Owner-only by construction: the project was found among the caller's
    // own projects, and the only membership row written is the caller's.
    const updated = await database.projectMembers.updateMembership(project.id, user.id, {
      role: request.role,
      status: request.status,
    });
    if (!updated) return jsonResponse(404, { error: "You have no membership on the demo board." });
    console.info("demo-board: membership changed", { role: request.role, status: request.status });
  }

  return jsonResponse(200, await readBoard(database, user.id));
});

async function findDemoProject(database: Database, userId: string) {
  const owned = await database.projects.listByOwner(userId);
  return owned.find((project) => project.name === DEMO_PROJECT_NAME) ?? null;
}

async function resetBoard(database: Database, userId: string): Promise<void> {
  const existing = await findDemoProject(database, userId);
  // Members and tasks cascade with the project.
  if (existing) await database.projects.deleteOwnedById(existing.id, userId);

  const project = await database.projects.create({
    ownerId: userId,
    name: DEMO_PROJECT_NAME,
    description: "Tasks scoped by project role, enforced by the Access Graph.",
  });
  await database.projectMembers.create({ projectId: project.id, userId, role: "OWNER", status: "ACTIVE" });
  for (const task of SEED_TASKS) {
    const created = await database.tasks.create({ projectId: project.id, ...task });
    if (task.status === "DONE") {
      await database.tasks.updateInProject(created.id, project.id, { completedAt: new Date().toISOString() });
    }
  }
  console.info("demo-board: reset", { projectId: project.id, tasks: SEED_TASKS.length });
}

async function readBoard(database: Database, userId: string): Promise<DemoBoardResponse> {
  const project = await findDemoProject(database, userId);
  if (!project) return { board: null };
  const membership = await database.projectMembers.find(project.id, userId);
  if (!membership) return { board: null };

  const access = database.access.forRequest();
  const viewer = { id: userId };
  const projectVisible = await access.can("Project", project, viewer, "member");
  const stored = await database.tasks.listByProject(project.id);

  const tasks: DemoTask[] = [];
  for (const task of stored) {
    if (!(await access.visible("Task", task, viewer))) continue;
    const permissions = await access.permissions("Task", task, viewer);
    tasks.push({
      id: task.id,
      title: task.title,
      details: task.details,
      status: task.status,
      priority: task.priority,
      confidential: task.confidential,
      completedAt: task.completedAt,
      createdAt: task.createdAt,
      can: { update: permissions.update, delete: permissions.delete },
    });
  }
  tasks.sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  const createProbe = { projectId: project.id, title: "probe", confidential: false };
  return {
    board: {
      project: { id: project.id, name: project.name, description: project.description },
      membership: { role: membership.role, status: membership.status },
      projectVisible,
      roles: [...(await access.roles("Project", project, viewer))],
      can: {
        createTask: (await access.authorize("Task", "create", createProbe, viewer, { title: "probe" })).allowed,
        seeConfidential: await access.can("Project", project, viewer, "seeConfidential"),
      },
      tasks,
      hiddenTaskCount: stored.length - tasks.length,
    },
  };
}
