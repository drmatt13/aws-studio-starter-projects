/**
 * Studio and CI launch this production task with the reviewed database request.
 *
 * The task declares database: true, so the URL comes from the framework: in
 * AWS it logs in as the database's IAM login with a freshly signed token, and
 * TLS is verified against the RDS certificate authorities; against a local
 * Postgres it is the Compose URL. The token is good for opening connections
 * for 15 minutes, which a migration run is well inside.
 */
import { databaseUrl as resolveDatabaseUrl } from "aws-studio/runtime/database";
import { encodeDatabaseEnvelope } from "aws-studio/database/studio-migrations";
import { executeReviewedDatabaseTask } from "./review-task";

async function main(): Promise<number> {
  const input = process.env.FRAMEWORK_TASK_INPUT;
  if (!input) {
    console.error("DATABASE_REVIEW_REQUIRED: Start a reviewed production database plan or apply from Studio or db:migrate:cloud.");
    return 1;
  }
  // Leave transport time for the operator to observe a terminal task state.
  const deadline = setTimeout(() => {
    console.error("DATABASE_TASK_DEADLINE_EXCEEDED");
    process.exit(1);
  }, 12 * 60_000).unref();
  try {
    const envelope = await executeReviewedDatabaseTask(process.cwd(), input, await resolveDatabaseUrl());
    for (const line of encodeDatabaseEnvelope(envelope)) console.log(line);
    return ["reviewed", "applied", "unchanged"].includes(envelope.status) ? 0 : 1;
  } finally { clearTimeout(deadline); }
}

main().then(
  (status) => { process.exitCode = status; },
  () => {
    console.error("DATABASE_TASK_ENTRY_FAILED");
    process.exitCode = 1;
  },
);
