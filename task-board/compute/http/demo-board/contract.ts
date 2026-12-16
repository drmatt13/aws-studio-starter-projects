import { z } from "zod";

/**
 * The demo board: one project, the caller's membership in it, and the tasks
 * the Access Graph in contract.prisma lets them see.
 *
 * `POST` drives the single-user demo. `reset` rebuilds the seeded board with
 * the caller as an ACTIVE OWNER. `setMembership` lets the project's owner try
 * the board as any role or status: their own row is the only one it touches.
 */
export const DemoProjectRoleSchema = z.enum(["OWNER", "MANAGER", "CONTRIBUTOR", "VIEWER"]);
export const DemoMembershipStatusSchema = z.enum(["INVITED", "ACTIVE", "SUSPENDED"]);
export const DemoTaskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "BLOCKED", "DONE"]);
export const DemoTaskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export const DemoBoardRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reset") }),
  z.object({
    action: z.literal("setMembership"),
    role: DemoProjectRoleSchema,
    status: DemoMembershipStatusSchema.default("ACTIVE"),
  }),
]);

export type DemoBoardRequest = z.infer<typeof DemoBoardRequestSchema>;

export const DemoTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  details: z.string().nullable(),
  status: DemoTaskStatusSchema,
  priority: DemoTaskPrioritySchema,
  confidential: z.boolean(),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  /** What the Access Graph lets the caller do to this row. */
  can: z.object({ update: z.boolean(), delete: z.boolean() }),
});

export type DemoTask = z.infer<typeof DemoTaskSchema>;

export const DemoBoardResponseSchema = z.object({
  /** Null until the caller creates the board with `reset`. */
  board: z
    .object({
      project: z.object({ id: z.string(), name: z.string(), description: z.string().nullable() }),
      membership: z.object({ role: DemoProjectRoleSchema, status: DemoMembershipStatusSchema }),
      /** False when the Access Graph hides the project itself (no ACTIVE membership). */
      projectVisible: z.boolean(),
      /** Roles the Access Graph resolved for the caller (empty unless ACTIVE). */
      roles: z.array(z.string()),
      can: z.object({ createTask: z.boolean(), seeConfidential: z.boolean() }),
      tasks: z.array(DemoTaskSchema),
      /** Demo-only disclosure: how many stored tasks the rules withheld. */
      hiddenTaskCount: z.number().int(),
    })
    .nullable(),
});

export type DemoBoardResponse = z.infer<typeof DemoBoardResponseSchema>;

export const contract = {
  request: DemoBoardRequestSchema,
  response: DemoBoardResponseSchema,
} as const;
