import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { assertReviewedWriter, reviewedDatabaseSession } from "../../compute/tasks/db-migrate/review-task";

const identity = {
  deployment: "fixture-production",
  account: "111122223333",
  region: "us-east-1",
  taskDefinitionArn: "arn:aws:ecs:us-east-1:111122223333:task-definition/fixture:1",
  writer: { resourceId: "db-WRITER", host: "fixture.example", port: 5432, databaseName: "fixture" },
};
const taskEnvironment = { DATABASE_REVIEW_WRITER_IDENTITY: "1", PRIMARY_DATABASE_RESOURCE_ID: "db-WRITER", PRIMARY_DATABASE_AUTH: "iam" };
const connection = "postgresql://app_user:synthetic@fixture.example:5432/fixture?sslmode=verify-full";

test("production database task refuses to start without a reviewed input", () => {
  const env = { ...process.env };
  delete env.FRAMEWORK_TASK_INPUT;
  const entry = path.resolve(__dirname, "../../compute/tasks/db-migrate/migrate.ts");
  const child = spawnSync(process.execPath, ["--import", "tsx", entry], { env, encoding: "utf8" });
  assert.equal(child.status, 1);
  assert.match(child.stderr, /DATABASE_REVIEW_REQUIRED/);
});

test("reviewed task verifies the deployment's direct writer and verified TLS before SQL", () => {
  assert.doesNotThrow(() => assertReviewedWriter(identity, connection, taskEnvironment));
  const restored = { ...identity, writer: { ...identity.writer, resourceId: "db-RESTORED" } };
  assert.throws(() => assertReviewedWriter(restored, connection, taskEnvironment), /DATABASE_REVIEW_WRITER_CHANGED/);
  assert.throws(() => assertReviewedWriter(identity, connection.replace("fixture.example", "proxy.example"), taskEnvironment), /DATABASE_REVIEW_WRITER_CHANGED/);
  assert.throws(() => assertReviewedWriter(identity, connection.replace("/fixture?", "/other?"), taskEnvironment), /DATABASE_REVIEW_WRITER_CHANGED/);
  assert.throws(() => assertReviewedWriter(identity, connection.replace("verify-full", "require"), taskEnvironment), /DATABASE_REVIEW_WRITER_CHANGED/);
  assert.throws(() => assertReviewedWriter(identity, connection, { ...taskEnvironment, DATABASE_REVIEW_WRITER_IDENTITY: undefined }), /DATABASE_REVIEW_WRITER_CHANGED/);
});

test("production database sessions bound lock and query time while keeping inspection read-only", () => {
  const read = new URL(reviewedDatabaseSession(connection, "read"));
  const write = new URL(reviewedDatabaseSession(connection, "write"));
  for (const url of [read, write]) {
    assert.equal(url.searchParams.get("sslmode"), "verify-full");
    assert.match(url.searchParams.get("options")!, /lock_timeout=10000.*idle_in_transaction_session_timeout=30000/);
  }
  assert.match(read.searchParams.get("options")!, /default_transaction_read_only=on.*statement_timeout=60000/);
  assert.match(write.searchParams.get("options")!, /statement_timeout=120000/);
  assert.doesNotMatch(write.searchParams.get("options")!, /default_transaction_read_only/);
});
