import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { resolveConfig } from "vite";
import { localClientPort, localClientUrl, readLocalClientUrl } from "aws-studio/cli/local-client.mts";

const root = path.resolve(import.meta.dirname, "../../..");
const fixtures: string[] = [];
function fixture() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "client-port-"));
  fixtures.push(directory);
  mkdirSync(path.join(directory, "cdk-app"));
  return directory;
}
afterEach(() => {
  vi.unstubAllEnvs();
  for (const directory of fixtures.splice(0)) rmSync(directory, { recursive: true, force: true });
});

it("configures Vite's actual dev server from the selected authored URL, ignoring inherited URL values", async () => {
  const directory = fixture();
  const file = path.join(directory, "selected.env");
  writeFileSync(file, "LOCAL_DEV_URL=http://127.0.0.1:43123/\n");
  vi.stubEnv("FRAMEWORK_INPUTS_FILE", file);
  vi.stubEnv("LOCAL_DEV_URL", "http://localhost:49999");
  vi.stubEnv("VITE_API_GATEWAY_URL", "http://localhost:8080");
  const config = await resolveConfig({ root: path.join(root, "client-app"), mode: "development" }, "serve");
  expect(config.server.port).toBe(43123);
  expect(config.server.strictPort).toBe(true);
  expect(Object.keys(config.server.proxy ?? {}).some(key => new RegExp(key).test("/api/graphql"))).toBe(true);
});

it("uses the development file and the existing default for missing or blank settings", () => {
  const directory = fixture();
  const file = path.join(directory, "cdk-app", ".env.dev");
  for (const contents of [undefined, "", "LOCAL_DEV_URL=\n", 'LOCAL_DEV_URL="  "\n']) {
    if (contents !== undefined) writeFileSync(file, contents);
    expect(readLocalClientUrl(directory, { LOCAL_DEV_URL: "http://localhost:49999" }).origin).toBe("http://localhost:3000");
  }
  writeFileSync(file, "LOCAL_DEV_URL=http://localhost:43124/\n");
  expect(readLocalClientUrl(directory, {}).origin).toBe("http://localhost:43124");
  expect(readLocalClientUrl(directory, { FRAMEWORK_INPUTS_FILE: path.join(directory, "missing.env") }).origin).toBe("http://localhost:3000");
});

it("handles standard URL ports and rejects invalid origins without echoing private input", () => {
  expect(localClientPort(localClientUrl("http://localhost"))).toBe(80);
  expect(localClientPort(localClientUrl("https://localhost"))).toBe(443);
  expect(localClientPort(localClientUrl("http://localhost:65535"))).toBe(65535);
  for (const value of ["private-invalid-url", "http://localhost:0", "http://localhost:65536", "ftp://localhost:3100", "http://user:private-password@localhost:3100", "http://localhost:3100/path", "http://localhost:3100?query=1", "http://localhost:3100#fragment"]) {
    expect(() => localClientUrl(value)).toThrow(/LOCAL_DEV_URL/);
    try { localClientUrl(value); } catch (error) { expect(String(error)).not.toContain("private-"); }
  }
});
