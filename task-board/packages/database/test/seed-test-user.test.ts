import assert from "node:assert/strict";
import { test } from "node:test";
import { localTestAccountInputs } from "../../../cdk-app/framework-inputs.js";
import type { UserRecord, UserRepository } from "../src/contracts.js";
import {
  seedTestUser,
  testUserSettings,
  type CognitoTestUser,
  type TestUserDirectory,
} from "../scripts/seed-test-user.js";

const settings = { email: "testuser@example.com", password: "a-long-password" };

function fakeUsers(seed: UserRecord[] = []) {
  const rows = [...seed];
  const repository: UserRepository = {
    findById: async (id) => rows.find((r) => r.id === id) ?? null,
    findByCognitoSub: async (sub) => rows.find((r) => r.cognitoSub === sub) ?? null,
    findByEmail: async (email) => rows.find((r) => r.email === email) ?? null,
    findByCognitoSubOrEmail: async (sub, email) =>
      rows.find((r) => r.cognitoSub === sub || r.email === email) ?? null,
    create: async (input) => {
      const row: UserRecord = {
        id: `id-${rows.length + 1}`,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...input,
      };
      rows.push(row);
      return row;
    },
    updateById: async () => null,
    updateByCognitoSub: async () => null,
  };
  return { repository, rows };
}

function fakeDirectory(existing?: CognitoTestUser) {
  const calls: string[] = [];
  const passwords: string[] = [];
  let account = existing;
  let failCreate: Error | undefined;
  const directory: TestUserDirectory = {
    find: async () => account,
    create: async (email, password, name) => {
      calls.push(`create ${email} ${name.givenName} ${name.familyName}`);
      passwords.push(password);
      if (failCreate) throw failCreate;
      account = { sub: "sub-new", ...name, emailVerified: true };
      return account;
    },
    markEmailVerified: async (email) => {
      calls.push(`verify ${email}`);
    },
    setPermanentPassword: async (email, password) => {
      calls.push(`password ${email}`);
      passwords.push(password);
    },
  };
  return {
    directory,
    calls,
    passwords,
    failCreateWith(error: Error) {
      failCreate = error;
    },
  };
}

// What a development export wrote to root .env and Compose hands the service.
const exported = "my-aws-app";

test("settings come from cdk-app/.env.dev, with the email normalized", () => {
  assert.deepEqual(
    testUserSettings({
      LOCAL_TEST_USER_EMAIL: "  TestUser@Example.com ",
      LOCAL_TEST_USER_PASSWORD: "a-long-password",
    }, exported),
    { status: "ready", settings },
  );
});

test("reference account uses the email default and a single private password", () => {
  const privatePassword = "example-private-password";
  const inputs = { LOCAL_TEST_USER_PASSWORD: privatePassword };
  assert.deepEqual(testUserSettings(localTestAccountInputs(inputs), exported), {
    status: "ready", settings: { email: "testuser@example.com", password: privatePassword },
  });
  const overridden = localTestAccountInputs({ ...inputs, LOCAL_TEST_USER_PASSWORD: settings.password });
  assert.equal(overridden.LOCAL_TEST_USER_PASSWORD, settings.password);
  assert.equal(localTestAccountInputs({}).LOCAL_TEST_USER_PASSWORD, undefined);
});

test("only a development export's pool ever gets a test user", () => {
  const configured = { LOCAL_TEST_USER_EMAIL: settings.email, LOCAL_TEST_USER_PASSWORD: settings.password };
  // root .env not written by a development export: its pool could be anyone's.
  for (const deployment of [undefined, "", "  "]) {
    const outcome = testUserSettings(configured, deployment);
    assert.equal(outcome.status, "skipped");
    assert.match(outcome.status === "skipped" ? outcome.reason : "", /development export/);
  }
  // A leftover PROD_DEPLOYMENT=true still refuses, whatever was exported.
  for (const PROD_DEPLOYMENT of ["true", " TRUE "]) {
    const outcome = testUserSettings({ ...configured, PROD_DEPLOYMENT }, exported);
    assert.equal(outcome.status, "skipped");
    assert.match(outcome.status === "skipped" ? outcome.reason : "", /PROD_DEPLOYMENT=true/);
  }
  assert.equal(testUserSettings({ ...configured, PROD_DEPLOYMENT: "false" }, exported).status, "ready");
});

test("without both settings there is nothing to create", () => {
  assert.equal(testUserSettings({}, exported).status, "skipped");
  assert.equal(testUserSettings({ LOCAL_TEST_USER_EMAIL: settings.email }, exported).status, "skipped");
  assert.equal(testUserSettings({ LOCAL_TEST_USER_PASSWORD: "x" }, exported).status, "skipped");
});

test("creates the Cognito account and its row on a fresh deployment", async () => {
  const users = fakeUsers();
  const cognito = fakeDirectory();

  const outcome = await seedTestUser({ settings, cognito: cognito.directory, users: users.repository });

  assert.equal(outcome.status, "ready");
  assert.deepEqual(cognito.calls, [
    "create testuser@example.com Test User",
    "password testuser@example.com",
  ]);
  assert.deepEqual(cognito.passwords, [settings.password, settings.password]);
  assert.deepEqual(
    users.rows.map(({ cognitoSub, email, firstName, lastName }) => ({ cognitoSub, email, firstName, lastName })),
    [{ cognitoSub: "sub-new", email: settings.email, firstName: "Test", lastName: "User" }],
  );
  assert.ok(outcome.status === "ready" && outcome.createdInCognito && outcome.createdRow);
});

test("a repeated Create preserves the row and password", async () => {
  const row: UserRecord = {
    id: "id-1",
    cognitoSub: "sub-1",
    email: settings.email,
    firstName: "Edited",
    lastName: "In App",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const users = fakeUsers([row]);
  const cognito = fakeDirectory({ sub: "sub-1", givenName: "Test", familyName: "User", emailVerified: true });

  const outcome = await seedTestUser({ settings, cognito: cognito.directory, users: users.repository });

  assert.deepEqual(cognito.calls, []);
  assert.equal(users.rows.length, 1);
  assert.equal(users.rows[0].firstName, "Edited");
  assert.ok(outcome.status === "ready" && !outcome.createdInCognito && !outcome.createdRow);
});

test("an existing account with an unverified email is verified, and its missing row created", async () => {
  const users = fakeUsers();
  const cognito = fakeDirectory({ sub: "sub-1", givenName: "Ada", familyName: "Lovelace", emailVerified: false });

  const skipped = await seedTestUser({ settings, cognito: cognito.directory, users: users.repository });
  assert.equal(skipped.status, "skipped");
  assert.deepEqual(cognito.calls, []);
  assert.equal(users.rows.length, 0);

  const outcome = await seedTestUser({ resetExisting: true, settings, cognito: cognito.directory, users: users.repository });

  assert.deepEqual(cognito.calls, ["verify testuser@example.com", "password testuser@example.com"]);
  assert.equal(users.rows[0].cognitoSub, "sub-1");
  assert.equal(users.rows[0].firstName, "Ada");
  assert.ok(outcome.status === "ready" && outcome.createdRow);
});

test("a Cognito failure writes no row", async () => {
  const users = fakeUsers();
  const cognito = fakeDirectory();
  cognito.failCreateWith(new Error("Password did not conform with policy: Password not long enough"));

  const outcome = await seedTestUser({ settings, cognito: cognito.directory, users: users.repository });

  assert.deepEqual(outcome, {
    status: "skipped",
    reason: "Password did not conform with policy: Password not long enough",
  });
  assert.equal(users.rows.length, 0);
});

test("a row holding the email for another identity is reported, not overwritten", async () => {
  const stale: UserRecord = {
    id: "id-1",
    cognitoSub: "sub-old",
    email: settings.email,
    firstName: "Old",
    lastName: "Pool",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const users = fakeUsers([stale]);
  const cognito = fakeDirectory();

  const outcome = await seedTestUser({ settings, cognito: cognito.directory, users: users.repository });

  assert.equal(outcome.status, "skipped");
  assert.match(outcome.status === "skipped" ? outcome.reason : "", /different Cognito identity/);
  assert.deepEqual(users.rows, [stale]);
});

test("a fresh database gets the existing verified identity without a password reset", async () => {
  const users = fakeUsers();
  const cognito = fakeDirectory({ sub: "sub-1", givenName: "Test", familyName: "User", emailVerified: true });
  const options = { settings, cognito: cognito.directory, users: users.repository };
  assert.equal((await seedTestUser(options)).status, "ready");
  assert.equal((await seedTestUser(options)).status, "ready");
  assert.deepEqual(cognito.calls, []);
  assert.equal(users.rows.length, 1);
  assert.equal(users.rows[0].cognitoSub, "sub-1");
});

test("the local Stack Hook ignores production, Modify and Delete events", async () => {
  const { lambdaHandler } = await import("../../../compute/custom-resources/seed-test-user/index.js");
  await lambdaHandler({ mode: "prod", operation: "create", operationId: "test",
    deployment: { name: "test", region: "us-east-1", account: "123456789012" } });
  for (const operation of ["modify", "delete"] as const) {
    await lambdaHandler({ mode: "dev", operation, operationId: "test" });
  }
});

test("the Create hook refuses a non-Compose database before touching Cognito", async () => {
  const { lambdaHandler } = await import("../../../compute/custom-resources/seed-test-user/index.js");
  const prior = process.env.PRIMARY_DATABASE_URL;
  try {
    process.env.PRIMARY_DATABASE_URL = "postgresql://other.invalid/app_db";
    await assert.rejects(lambdaHandler({ mode: "dev", operation: "create", operationId: "test" }),
      /development pool and local Compose database/);
  } finally {
    if (prior === undefined) delete process.env.PRIMARY_DATABASE_URL;
    else process.env.PRIMARY_DATABASE_URL = prior;
  }
});

test("the seed hook binds dev-only email and password inputs and stays out of cloud targets", async () => {
  const { getCloudTargets, referenceForGraph } = await import("aws-studio/config");
  const { loadFrameworkConfig } = await import("aws-studio/config/source");
  const { resolveLocalWorkloadEnvironment } = await import("aws-studio/local");
  const { inputs } = await import("../../../framework-config/inputs/index.js");
  const config = loadFrameworkConfig();
  const { email, password } = inputs.testUser;
  assert.equal(password.kind, "secret");
  for (const field of [email, password]) {
    assert.equal(referenceForGraph(field, "prod").absent, true);
    assert.ok(!referenceForGraph(field, "dev").absent);
  }
  for (const mode of ["dev", "prod"] as const) {
    assert.ok(!getCloudTargets(config, ["customResource"], mode).some(target => target.id === "seed-test-user"));
  }
  const manifest = {
    version: 1 as const, mode: "dev" as const, account: "123456789012",
    deployment: "fixture-dev", region: "us-east-1", integrations: {},
    attributes: { '[["cognito","userPool"],"userPoolId"]': "us-east-1_fixture" },
  };
  const options = {
    repositoryRoot: process.cwd(), environment: {}, manifest,
    authored: { LOCAL_TEST_USER_EMAIL: "custom@example.com", LOCAL_TEST_USER_PASSWORD: "private-fixture" },
  };
  const legacy = await resolveLocalWorkloadEnvironment(config, "lambda:seed-test-user", options);
  assert.equal(legacy.LOCAL_TEST_USER_EMAIL, "custom@example.com");
  assert.equal(legacy.LOCAL_TEST_USER_PASSWORD, undefined);
  assert.equal(legacy.LOCAL_TEST_USER_PASSWORD_ARN, undefined);
  const arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:fixture";
  const current = await resolveLocalWorkloadEnvironment(config, "lambda:seed-test-user", {
    ...options, authored: {}, manifest: { ...manifest, attributes: {
      ...manifest.attributes, '[["testUser","password"],"secretArn"]': arn,
    } },
  });
  assert.equal(current.LOCAL_TEST_USER_EMAIL, "testuser@example.com");
  assert.equal(current.LOCAL_TEST_USER_PASSWORD_ARN, arn);
  assert.equal(current.LOCAL_TEST_USER_PASSWORD, undefined);
});
