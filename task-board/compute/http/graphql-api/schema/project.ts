import type { ProjectRecord } from "@repo/database";
import { withGraphQLAccessMutation } from "aws-studio/graphql/access";
import { z } from "zod";
import { builder } from "./builder";
import { invalidPayload, notFound } from "./errors";
import { requireCurrentUserId } from "../graphql-context";

const CreateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(500).nullish(),
  })
  .strict();

// Only the fields listed here reach the client. `ownerId` is deliberately
// absent: a foreign key is internal plumbing, and every row this API returns
// already belongs to the caller.
const Project = builder.objectRef<ProjectRecord>("Project").implement({
  access: { model: "Project" },
  fields: (t) => ({
    id: t.exposeID("id"),
    name: t.exposeString("name"),
    description: t.exposeString("description", { nullable: true }),
    archived: t.exposeBoolean("archived"),
    createdAt: t.exposeString("createdAt"),
    updatedAt: t.exposeString("updatedAt"),
  }),
});

const CreateProjectPayload = builder
  .objectRef<{ project: ProjectRecord }>("CreateProjectPayload")
  .implement({
    fields: (t) => ({
      project: t.field({
        type: Project,
        resolve: (payload) => payload.project,
      }),
    }),
  });

const SetProjectArchivedPayload = builder
  .objectRef<{ project: ProjectRecord }>("SetProjectArchivedPayload")
  .implement({
    fields: (t) => ({
      project: t.field({
        type: Project,
        resolve: (payload) => payload.project,
      }),
    }),
  });

const CreateProjectInput = builder.inputType("CreateProjectInput", {
  fields: (t) => ({
    name: t.string({ required: true }),
    description: t.string(),
  }),
});

const DeleteProjectPayload = builder
  .objectRef<{ deletedId: string }>("DeleteProjectPayload")
  .implement({
    fields: (t) => ({ deletedId: t.exposeID("deletedId") }),
  });

builder.mutationField("deleteProject", (t) =>
  t.field({
    type: DeleteProjectPayload,
    args: { id: t.arg.id({ required: true }) },
    access: { model: "Project", verb: "delete", command: "deleteOwnedProject" },
    resolve: async (_parent, args, context, info) => {
      const deleted = await context.database.projectPolicy.writeOwnedProject(
        String(args.id), await requireCurrentUserId(context),
        ({ row, runtime, remove }) => withGraphQLAccessMutation(context, info, { row, runtime, assigned: {} }, remove),
      );
      if (!deleted) {
        throw notFound("Project not found");
      }

      return { deletedId: deleted.id };
    },
  }),
);

builder.queryField("projects", (t) =>
  t.field({
    type: [Project],
    resolve: async (_parent, _args, context) =>
      context.database.projects.listByOwner(await requireCurrentUserId(context)),
  }),
);

builder.mutationField("createProject", (t) =>
  t.field({
    type: CreateProjectPayload,
    args: { data: t.arg({ type: CreateProjectInput, required: true }) },
    access: { model: "Project", verb: "create", command: "createOwnedProject" },
    resolve: async (_parent, args, context, info) => {
      const parsed = CreateProjectSchema.safeParse(args.data);

      if (!parsed.success) {
        throw invalidPayload("Invalid project payload", parsed.error);
      }

      const ownerId = await requireCurrentUserId(context);
      const assigned = {
        name: parsed.data.name,
        ...(parsed.data.description === undefined ? {} : { description: parsed.data.description }),
      };
      const project = await context.database.projectPolicy.createWithAccess((runtime, create) =>
        withGraphQLAccessMutation(context, info, { row: { ownerId, ...assigned }, runtime, assigned },
          (checked) => create({ ownerId, ...checked })),
      );

      return { project };
    },
  }),
);

builder.mutationField("setProjectArchived", (t) =>
  t.field({
    type: SetProjectArchivedPayload,
    args: {
      id: t.arg.id({ required: true }),
      archived: t.arg.boolean({ required: true }),
    },
    access: { model: "Project", verb: "update", command: "archiveOwnedProject" },
    resolve: async (_parent, args, context, info) => {
      const project = await context.database.projectPolicy.writeOwnedProject(
        String(args.id), await requireCurrentUserId(context),
        ({ row, runtime, update }) => withGraphQLAccessMutation(
          context, info, { row, runtime, assigned: { archived: args.archived } }, update,
        ),
      );

      if (!project) {
        throw notFound("Project not found");
      }

      return { project };
    },
  }),
);
