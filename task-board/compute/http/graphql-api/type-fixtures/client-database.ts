/**
 * API typecheck root: resolvers reach only the client repositories.
 *
 * Each `@ts-expect-error` below fails the API typecheck when the repository it
 * names becomes reachable from a resolver's context, so widening
 * GraphQLContext.database is a deliberate, reviewed change.
 */
import type { GraphQLContext } from "../graphql-context";

declare const context: GraphQLContext;

// Reachable: session user, owner-scoped projects and the Task policy write boundary.
void context.database.users.findByCognitoSub;
void context.database.users.updateByCognitoSub;
void context.database.projects.listByOwner;
void context.database.projectPolicy.createWithAccess;
void context.database.projectPolicy.writeOwnedProject;

// @ts-expect-error Direct Project creates bypass the Access Graph command.
void context.database.projects.create;
// @ts-expect-error Direct Project updates bypass the Access Graph command.
void context.database.projects.updateOwnedById;
// @ts-expect-error Direct Project deletes bypass the Access Graph command.
void context.database.projects.deleteOwnedById;

void context.database.taskPolicy.listByProject;
void context.database.taskPolicy.updateWithAccess;

// @ts-expect-error Memberships are added by the server, never by a resolver.
void context.database.projectMembers;
// @ts-expect-error Unrestricted Task repository methods never reach GraphQL.
void context.database.tasks;
// @ts-expect-error Resolvers receive one scoped evaluator via context.access.
void context.database.access;
