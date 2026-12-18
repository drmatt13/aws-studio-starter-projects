import type { AuthenticatedCognitoSession } from "aws-studio/runtime/auth";
import { createGraphQLAccessContext, type GraphQLAccessContext } from "aws-studio/graphql/access";
import type { Database } from "@repo/database";
import { notFound } from "./schema/errors";

/** Membership administration and unrestricted database adapters stay private. */
export type ClientDatabase = Pick<Database, "users" | "projectPolicy" | "taskPolicy"> & {
  projects: Pick<Database["projects"], "listByOwner">;
};

export type GraphQLContext = {
  session: AuthenticatedCognitoSession;
  database: ClientDatabase;
  access: GraphQLAccessContext;
};

export function createGraphQLContext(session: AuthenticatedCognitoSession, database: Database): GraphQLContext {
  const context: GraphQLContext = {
    session,
    database,
    access: createGraphQLAccessContext(() => database.access.forRequest(), async () => ({
      id: await requireCurrentUserId(context),
    })),
  };
  return context;
}

/**
 * One lookup per request, however many resolvers ask. Keyed by the context
 * object, which GraphQL creates once per request and discards with it.
 */
const currentUserIds = new WeakMap<GraphQLContext, Promise<string>>();

/**
 * The application user id behind this request's session.
 *
 * The session carries a Cognito sub; application rows are owned by the
 * application user's id. Every owner-scoped resolver needs the second, and a
 * request touching three root fields would otherwise look it up three times.
 * Answers NOT_FOUND when the signed-in user has no application row yet.
 */
export function requireCurrentUserId(context: GraphQLContext): Promise<string> {
  let pending = currentUserIds.get(context);
  if (!pending) {
    pending = context.database.users
      .findByCognitoSub(context.session.payload.sub)
      .then((user) => {
        if (!user) throw notFound("User not found");
        return user.id;
      });
    currentUserIds.set(context, pending);
  }
  return pending;
}
