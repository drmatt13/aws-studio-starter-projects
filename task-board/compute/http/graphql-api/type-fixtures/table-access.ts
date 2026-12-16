/**
 * API typecheck root: the generated field access settings describe the records
 * the GraphQL API returns.
 *
 * Every closed field named in packages/database/src/generated/client-access.ts
 * must be a column of the record its table-backed GraphQL type is built from,
 * so a renamed or dropped column cannot leave a stale setting that the runtime
 * suite (schema/client-access.test.ts) would silently skip.
 */
import type { ProjectRecord, UserRecord } from "@repo/database";
import type { ClientAccess } from "../../../../packages/database/src/generated/client-access";

type Covers<Row, Keys> = [Keys] extends [keyof Row] ? true : false;
type Closed<Model extends keyof ClientAccess> = keyof ClientAccess[Model];

/** GraphQL `CurrentUser` is built from a User row. */
export const userSettingsNameColumns: Covers<UserRecord, Closed<"User">> = true;
/** GraphQL `Project` is built from a Project row. */
export const projectSettingsNameColumns: Covers<ProjectRecord, Closed<"Project">> = true;

// @ts-expect-error A setting that names no column is not covered.
export const staleSettingRejected: Covers<ProjectRecord, Closed<"Project"> | "notAColumn"> = true;
