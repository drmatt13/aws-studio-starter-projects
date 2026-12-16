import { authenticated } from "aws-studio/runtime/auth";
import { databaseConnection } from "aws-studio/runtime/database";
import { jsonResponse, parseJsonBody } from "aws-studio/runtime/http";
import { getDatabase, type AccessDecision } from "@repo/database";
import {
  DemoTasksRequestSchema,
  type DemoTasksRequest,
  type DemoTasksResponse,
} from "./contract";

/** Must match compute/http/demo-board: the board is the caller's project of this name. */
const DEMO_PROJECT_NAME = "AWS Demo Board";

function refused(decision: AccessDecision) {
  const status = decision.code === "NOT_FOUND" ? 404 : decision.code === "BAD_USER_INPUT" ? 400 : 403;
  const { code, reason, field, condition } = decision;
  console.warn("demo-tasks: Access Graph refused", { code, reason, field, condition });
  return jsonResponse(status, {
    ok: false,
    denied: { code, reason, field, condition },
    error: `Access Graph refused: ${reason ?? code ?? "denied"}${field ? ` (${field})` : ""}`,
  } satisfies DemoTasksResponse);
}

/**
 * `POST /demo/tasks` — create, update or delete a task on the demo board.
 * Every write is authorized by the compiled `/// @access` rules first, with the
 * stored row and the fields the client assigns.
 */
export const lambdaHandler = authenticated(async (event, session) => {
  let request: DemoTasksRequest;
  try {
    request = DemoTasksRequestSchema.parse(parseJsonBody(event.body));
  } catch (error) {
    return jsonResponse(400, { ok: false, error: error instanceof Error ? error.message : String(error) });
  }

  const database = getDatabase(databaseConnection());
  const user = await database.users.findByCognitoSub(session.payload.sub);
  if (!user) return jsonResponse(404, { ok: false, error: "No application user for this session." });
  // Membership can make the board visible to others; this demo addresses the
  // caller's own board, so the project is found among the projects they own.
  const project = (await database.projects.listByOwner(user.id))
    .find((candidate) => candidate.name === DEMO_PROJECT_NAME);
  if (!project) return jsonResponse(404, { ok: false, error: "Create the demo board first." });

  const access = database.access.forRequest();
  const viewer = { id: user.id };

  if (request.action === "create") {
    const { action: _action, ...assigned } = request;
    const row = { projectId: project.id, ...assigned };
    const decision = await access.authorize("Task", "create", row, viewer, assigned);
    if (!decision.allowed) return refused(decision);
    const task = await database.tasks.create(row);
    return jsonResponse(201, { ok: true, taskId: task.id } satisfies DemoTasksResponse);
  }

  const task = await database.tasks.findInProject(request.id, project.id);
  if (!task) return jsonResponse(404, { ok: false, error: "No such task." } satisfies DemoTasksResponse);

  if (request.action === "delete") {
    const decision = await access.authorize("Task", "delete", task, viewer);
    if (!decision.allowed) return refused(decision);
    await database.tasks.deleteInProject(task.id, project.id);
    return jsonResponse(200, { ok: true, taskId: task.id } satisfies DemoTasksResponse);
  }

  const { action: _action, id: _id, ...changes } = request;
  const assigned = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
  if (Object.keys(assigned).length === 0) {
    return jsonResponse(400, { ok: false, error: "Nothing to update." } satisfies DemoTasksResponse);
  }
  const decision = await access.authorize("Task", "update", task, viewer, assigned);
  if (!decision.allowed) return refused(decision);

  // completedAt is readonly to clients; the server stamps it with the status.
  const completedAt = changes.status === undefined
    ? undefined
    : changes.status === "DONE"
      ? task.completedAt ?? new Date().toISOString()
      : null;
  await database.tasks.updateInProject(task.id, project.id, {
    ...changes,
    ...(completedAt === undefined ? {} : { completedAt }),
  });
  return jsonResponse(200, { ok: true, taskId: task.id } satisfies DemoTasksResponse);
});
