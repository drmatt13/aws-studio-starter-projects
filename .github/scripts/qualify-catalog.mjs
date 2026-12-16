// Run from the Studio checkout with node --import tsx. Use the actual picker,
// public-file reader, archive validator and verifier for the supported host.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkTemplate } from "./template-proof.mjs";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const requireStudio = createRequire(path.resolve("package.json"));
const { catalogChoices } = requireStudio("./client-app/server/starter-picker.ts");
const { inspectInstall } = requireStudio("./client-app/server/project-install.ts");
const { readCIObservation } = requireStudio("aws-studio/contract-chain/ci-observation");
const { writeStarterFiles } = requireStudio("./scripts/test-project-source.mjs");
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const commit = git("rev-parse", "--verify", "HEAD^{commit}");
const catalog = JSON.parse(git("show", commit + ":starters.json"));
const choices = catalogChoices(root, commit);
assert.ok(choices.length && choices.length === catalog.starters.length,
  "Every starter needs a qualification host compatible with its declared minimum and protocol.");
const listed = catalog.starters.map(item => item.directory).sort();
const actual = git("ls-tree", "-d", "--name-only", commit).split("\n").filter(dir => ![".github", "history"].includes(dir)).sort();
assert.deepEqual(listed, actual, "Register every top-level application exactly once.");
for (const [index, choice] of choices.entries()) {
  const item = catalog.starters[index];
  const app = realpathSync(mkdtempSync(path.join(os.tmpdir(), "catalog-")));
  try {
    console.log("Qualifying", item.id, commit);
    writeStarterFiles(app, choice.files());
    inspectInstall(app);
    const read = file => JSON.parse(readFileSync(path.join(app, file), "utf8"));
    const manifest = read("package.json");
    assert.equal(manifest.private, true);
    assert.deepEqual(read("cdk-app/cdk.json").context["framework:targets"] ?? {}, {});
    const run = args => execFileSync(process.execPath, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, AWS_EC2_METADATA_DISABLED: "true" } });
    const snapshot = JSON.parse(run(["client-app/launch.mjs", "--project", app, "--print"]));
    assert.equal(snapshot.repositoryRoot, app);
    for (const mode of ["dev", "prod"]) assert.equal(snapshot.models[mode].status, "ok");
    const contract = read("node_modules/aws-studio/package.json").studioCompatibility;
    assert.equal(contract.protocol, item.protocol);
    const { releaseIsOlder } = requireStudio("./scripts/release-compatibility.ts");
    assert.ok(!releaseIsOlder(item.minimumStudio, contract.minimumStudio));
    const result = spawnSync(process.execPath, ["node_modules/aws-studio/cli/aws-studio.cjs", "project:verify"], {
      cwd: app, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, AWS_EC2_METADATA_DISABLED: "true", npm_config_offline: "true" },
    });
    if (result.error) throw result.error;
    // Require a fresh final verifier response. Never promote exit 1 by itself.
    const output = result.stdout.trimEnd().replaceAll("\r\n", "\n");
    const last = output.lastIndexOf("\n{\n");
    assert.ok(last >= 0, output.slice(-1600));
    const report = readCIObservation(JSON.parse(output.slice(last + 1)));
    checkTemplate(read("graphql-chain.review.json"), result.status, report);
    console.log(item.id, "passed executable checks. App owner review remains pending.");
  } finally { rmSync(app, { recursive: true, force: true, maxRetries: 5 }); }
}
