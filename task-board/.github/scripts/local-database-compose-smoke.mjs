import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Test the same Dockerfile, Compose prerequisite and host startup command Studio
// uses. No exports, AWS credentials, authored dotenv files or user volumes enter
// this fixture. --cleanup is also run by CI's always() step after cancellation.
const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const cleanupOnly = process.argv.slice(2).includes("--cleanup");
const workflow = /^\d+$/.test(process.env.GITHUB_RUN_ID ?? "") && /^\d+$/.test(process.env.GITHUB_RUN_ATTEMPT ?? "");
assert.ok(!cleanupOnly || workflow, "Standalone cleanup requires the workflow's exact run ID and attempt.");
const project = `aws-studio-db-smoke-${workflow ? `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}` : `local-${randomUUID().replaceAll("-", "").slice(0, 12)}`}`;
const directory = path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), project);
const root = path.join(directory, "project");
const ownershipFile = path.join(directory, "fixture.json");
const volume = `${project}_postgres_data`;
const env = {
  ...process.env,
  FRAMEWORK_REPOSITORY_ROOT: root,
  COMPOSE_PROJECT_NAME: project,
  COMPOSE_FILE: path.join(root, "docker-compose.yml"),
  COMPOSE_DISABLE_ENV_FILE: "1",
  COMPOSE_PROFILES: "",
  LOCAL_AWS_CONFIG_DIR: path.join(directory, "empty-aws"),
  LOCAL_AWS_PROFILE: "database-smoke-no-aws",
  POSTGRES_HOST_PORT: "0",
  LOCAL_INVOCATION_RUNNER_HOST_PORT: "0",
  LOCAL_API_DEV_SERVER_HOST_PORT: "0",
  LOCAL_WS_DEV_SERVER_HOST_PORT: "0",
  PGADMIN_HOST_PORT: "0",
  USER_POOL_ID: "",
  USER_POOL_CLIENT_ID: "",
  COGNITO_DOMAIN_URL: "",
  LOCAL_BROWSER_ORIGINS: "",
  LOCAL_FRAMEWORK_DEPLOYMENT: "",
  LOCAL_FRAMEWORK_ACCOUNT: "",
};
delete env.COMPOSE_ENV_FILES;
delete env.COMPOSE_PATH_SEPARATOR;
delete env.FRAMEWORK_DOCKER_CLI;

function run(file, args, { inherited = false, allowFailure = false, timeout = 60_000 } = {}) {
  const result = spawnSync(file, args, { cwd: root, env, encoding: "utf8", timeout, maxBuffer: 2 * 1024 * 1024, ...(inherited ? { stdio: "inherit" } : {}) });
  if (!allowFailure) assert.equal(result.status, 0, `${file} ${args.join(" ")} failed: ${result.stderr ?? result.error?.message ?? "see output above"}`);
  return result;
}
const compose = (...args) => run("docker", ["compose", "-p", project, "-f", env.COMPOSE_FILE, ...args]);
function prepare(expected) {
  run(process.execPath, ["node_modules/aws-studio/cli/aws-studio.cjs", "dev", "--prepare-database", "--skip-generation", "--profile", "database-smoke-no-aws"], { inherited: true, timeout: 10 * 60_000 });
  const logs = compose("logs", "--no-color", "--no-log-prefix", "--tail", "80", "prisma-verify").stdout;
  const records = logs.split(/\r?\n/).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
  const result = records.filter(record => record.kind === "result" && record.commandId === "db.prepare-local").at(-1);
  assert.ok(result, "the image must emit the local database preparation result");
  assert.equal(result.envelope.ok, true);
  assert.equal(result.envelope.exitCode, 0);
  assert.equal(result.envelope.result.status, expected, "fresh storage initializes and retained storage only verifies");
  assert.match(result.envelope.result.inputsDigest, /^[a-f0-9]{64}$/);
  console.log(JSON.stringify({ composeDatabaseSmoke: { project, status: expected } }));
}
function cleanup() {
  if (!existsSync(ownershipFile)) return;
  assert.equal(JSON.parse(readFileSync(ownershipFile, "utf8")).project, project);
  compose("down", "--remove-orphans", "--timeout", "5");
  const inspected = run("docker", ["volume", "inspect", "--format", "{{json .Labels}}", volume], { allowFailure: true });
  if (inspected.status === 0) {
    const labels = JSON.parse(inspected.stdout);
    assert.equal(labels["com.docker.compose.project"], project, "cleanup requires fixture project ownership");
    assert.equal(labels["com.docker.compose.volume"], "postgres_data", "cleanup removes only the fixture's PostgreSQL volume");
    run("docker", ["volume", "rm", volume]);
  }
  const image = `${project}-prisma-verify`;
  const built = run("docker", ["image", "inspect", "--format", "{{json .Config.Labels}}", image], { allowFailure: true });
  if (built.status === 0) {
    const labels = JSON.parse(built.stdout);
    assert.equal(labels["com.docker.compose.project"], project, "image cleanup requires fixture project ownership");
    assert.equal(labels["com.docker.compose.service"], "prisma-verify");
    run("docker", ["image", "rm", image]);
  }
  if (existsSync(ownershipFile) && JSON.parse(readFileSync(ownershipFile, "utf8")).project === project) rmSync(directory, { recursive: true, force: true });
  console.log(JSON.stringify({ composeDatabaseSmoke: { project, cleanup: "owned containers, network, PostgreSQL volume and image removed" } }));
}

if (cleanupOnly) {
  cleanup();
} else {
  mkdirSync(directory, { mode: 0o700 });
  mkdirSync(env.LOCAL_AWS_CONFIG_DIR);
  try {
    // Named apps override COMPOSE_PROJECT_NAME. Only use tracked source in an
    // isolated checkout with the same unique name as the cleanup probes.
    const tracked = spawnSync("git", ["ls-files", "-z"], { cwd: source, encoding: "utf8" });
    assert.equal(tracked.status, 0);
    for (const file of tracked.stdout.split("\0").filter(Boolean)) {
      assert.ok(lstatSync(path.join(source, file)).isFile());
      assert.ok(!/(^|\/)\.env(?:\.|$)/.test(file) || /\.(example|template)$/.test(file));
      cpSync(path.join(source, file), path.join(root, file));
    }
    const file = path.join(root, "cdk-app/cdk.json");
    const settings = JSON.parse(readFileSync(file, "utf8"));
    settings.context["framework:app"] = project;
    writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
    run("npm", ["ci", "--offline", "--no-audit", "--no-fund"], { inherited: true, timeout: 10 * 60_000 });
    const existing = run("docker", ["ps", "--all", "--quiet", "--filter", `label=com.docker.compose.project=${project}`]);
    assert.equal(existing.stdout.trim(), "", "the smoke test requires a fresh dedicated Compose project");
    assert.notEqual(run("docker", ["volume", "inspect", volume], { allowFailure: true }).status, 0, "the smoke test requires a new PostgreSQL volume");
    const config = JSON.parse(compose("config", "--format", "json").stdout);
    assert.equal(config.name, project);
    writeFileSync(ownershipFile, JSON.stringify({ project }));
    for (const expected of ["initialized", "verified"]) prepare(expected);

    const services = run("docker", ["ps", "--all", "--filter", `label=com.docker.compose.project=${project}`, "--format", '{{.Label "com.docker.compose.service"}}']).stdout.trim().split(/\r?\n/).sort();
    assert.deepEqual(services, ["postgres", "prisma-verify"], "database preflight must not launch application or maintenance services");
  } finally {
    if (existsSync(ownershipFile)) cleanup();
    else rmSync(directory, { recursive: true, force: true });
  }
}
