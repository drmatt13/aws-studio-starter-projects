import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Studio mounts the source checkout read-only during independent checks.
const cache = resolve(process.env.STUDIO_CONTRACT_TEST_ROOT || join(packageRoot, ".cache"));
const rootConnection = "postgresql://root@localhost:5432/root_database";
const packageConnection = "postgresql://package@localhost:5432/package_database";
const shellConnection = "postgresql://shell@localhost:5432/shell_database";

function fixture(rootInputs: string, packageInputs: string) {
  mkdirSync(cache, { recursive: true });
  const root = mkdtempSync(join(cache, "prisma-config-"));
  const database = join(root, "packages/database");
  mkdirSync(database, { recursive: true });
  writeFileSync(join(root, "package.json"), '{"private":true,"type":"module"}\n');
  cpSync(join(packageRoot, "prisma.config.ts"), join(database, "prisma.config.ts"));
  writeFileSync(join(root, ".env"), rootInputs);
  writeFileSync(join(database, ".env"), packageInputs);
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

// Load through the same canonical loader Studio uses. Child processes isolate
// each inherited environment without rewriting the developer's private inputs.
function probe(root: string, connection?: string, reload = false) {
  const environment = { ...process.env };
  for (const name of ["DATABASE_URL", "VITE_CONFIG_ROOT", "VITE_CONFIG_PACKAGE"]) delete environment[name];
  if (connection !== undefined) environment.DATABASE_URL = connection;
  return JSON.parse(execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig, requireConfigSections } from "@prisma/orm-toolchain/config-loader";
const root = process.argv[1];
const before = { ...process.env };
const load = async () => {
  const loaded = await loadConfig(join(root, "packages/database/prisma.config.ts"), { cwd: join(root, "packages/database") });
  assert.equal(loaded.ok, true);
  const required = requireConfigSections(loaded.value, ["family", "target", "adapter", "extensions", "contract"]);
  assert.equal(required.ok, true);
  const names = new Set([...Object.keys(before), ...Object.keys(process.env)]);
  assert.deepEqual([...names].filter(name => before[name] !== process.env[name]), [], "loading database inputs must not change the host environment");
  return required.value.db?.connection;
};
const initial = await load();
let refreshed;
if (${reload}) {
  writeFileSync(join(root, ".env"), "DATABASE_URL=postgresql://fresh@localhost:5432/fresh_database\\nVITE_CONFIG_ROOT=fresh-client\\n");
  refreshed = await load();
}
console.log(JSON.stringify({ initial, refreshed }));
`, root], { cwd: packageRoot, env: environment, encoding: "utf8", timeout: 30_000 }));
}

test("authored Prisma configuration keeps dotenv inputs out of the host environment and preserves connection precedence", () => {
  for (const source of ["shell", "root", "package"] as const) {
    const f = fixture(
      `${source !== "package" ? `DATABASE_URL=${rootConnection}\n` : ""}VITE_CONFIG_ROOT=root-client\n`,
      `DATABASE_URL=${packageConnection}\nVITE_CONFIG_PACKAGE=package-client\n`,
    );
    try {
      assert.equal(probe(f.root, source === "shell" ? shellConnection : undefined).initial,
        source === "shell" ? shellConnection : source === "root" ? rootConnection : packageConnection);
    } finally { f.cleanup(); }
  }
});

test("reloading authored Prisma configuration reads updated inputs without retaining old dotenv values", () => {
  const f = fixture(`DATABASE_URL=${rootConnection}\nVITE_CONFIG_ROOT=old-client\n`, `DATABASE_URL=${packageConnection}\n`);
  try {
    assert.deepEqual(probe(f.root, undefined, true), {
      initial: rootConnection,
      refreshed: "postgresql://fresh@localhost:5432/fresh_database",
    });
  } finally { f.cleanup(); }
});
