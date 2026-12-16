import type { DatabaseClient } from "./client.js";
import { toTimestamptz } from "./timestamps.js";
import type {
  ProjectMemberRepository,
  TaskRepository,
} from "./contracts.js";
import {
  createAccessRuntime,
  type AccessRow,
  type AccessRuntime,
} from "aws-studio/database/access-runtime";
import type {
  AccessPolicy,
  ClientAccessSettings,
  RowAccessSettings,
} from "aws-studio/database/client-access";
import {
  accessPolicy,
  clientAccess,
  rowAccess,
} from "./generated/client-access.js";

/**
 * Membership rows. A role only counts while its membership is ACTIVE; that
 * rule lives in contract.prisma (`roles: members[status=ACTIVE].role`), not here.
 */
export function createProjectMemberRepository(
  client: DatabaseClient,
): ProjectMemberRepository {
  const members = client.orm.public.ProjectMember;

  return {
    find: async (projectId, userId) => members.first({ projectId, userId }),
    listByUser: async (userId) => members.where({ userId }).all(),
    create: async (input) => members.create(input),
    updateMembership: async (projectId, userId, input) =>
      members.where({ projectId, userId }).update(input),
  };
}

/**
 * Task rows, always addressed with their project. Who may read or write a task
 * is the Access Graph's decision (see {@link createDemoAccess}); this layer only
 * guarantees a task id never reaches a row in another project.
 */
export function createTaskRepository(client: Pick<DatabaseClient, "orm">): TaskRepository {
  const tasks = client.orm.public.Task;

  return {
    findInProject: async (id, projectId) => tasks.first({ id, projectId }),
    listByProject: async (projectId) => tasks.where({ projectId }).all(),
    create: async (input) => tasks.create(input),
    updateInProject: async (id, projectId, { completedAt, ...input }) =>
      tasks.where({ id, projectId }).update({
        ...input,
        ...(completedAt === undefined
          ? {}
          : { completedAt: completedAt === null ? null : toTimestamptz(completedAt) }),
      }),
    deleteInProject: async (id, projectId) =>
      tasks.where({ id, projectId }).delete(),
  };
}

/** The models the access rules follow when they resolve a scope or a role. */
const ACCESS_MODELS = ["User", "Project", "ProjectMember", "Task"] as const;
type AccessModel = (typeof ACCESS_MODELS)[number];

function isAccessModel(model: string): model is AccessModel {
  return (ACCESS_MODELS as readonly string[]).includes(model);
}

export interface AccessRepository {
  /** A fresh request-scoped runtime: lookups are memoized until it is dropped. */
  forRequest(): AccessRuntime;
}

export const databaseAccessPolicy = {
  policy: accessPolicy as unknown as AccessPolicy,
  rows: rowAccess as unknown as RowAccessSettings,
  settings: clientAccess as unknown as ClientAccessSettings,
};

/**
 * The compiled `/// @access(…)` rules of contract.prisma, evaluated against the
 * live database. One runtime per request: `snapshot()` memoizes each lookup so
 * a board of N tasks resolves the caller's membership once.
 *
 * The generated artifacts are `as const` literals; the interpreter takes the
 * mutable shapes it was written against, which is a widening, not a change.
 */
export function createAccessRepository(client: Pick<DatabaseClient, "orm">): AccessRepository {
  const orm = client.orm.public;

  const runtime = createAccessRuntime(
    databaseAccessPolicy.policy,
    databaseAccessPolicy.rows,
    databaseAccessPolicy.settings,
    {
      find: async (model, where) => {
        if (!isAccessModel(model)) {
          throw new Error(`Access rules asked for unmapped model ${model}.`);
        }
        // Each model's `where` is the key or foreign key the compiled rule
        // names, so it is a valid filter for that model by construction.
        const rows = await (
          orm[model] as unknown as {
            where(filter: AccessRow): { all(): Promise<AccessRow[]> };
          }
        )
          .where(where)
          .all();
        return rows;
      },
    },
  );

  return { forRequest: () => runtime.snapshot() };
}
