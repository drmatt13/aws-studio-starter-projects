import { definePrismaConfig } from "@prisma/cli-engine";
import { defineConfig as definePostgresConfig } from "@prisma/orm-postgres/config";
import { config as loadDotEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(packageRoot, "..", "..");

// Studio loads this config in its long-running host. Keep database inputs local
// so exported client settings cannot become stale inherited Vite overrides.
const environment = { ...process.env };
loadDotEnv({ path: resolve(repoRoot, ".env"), processEnv: environment, quiet: true });
loadDotEnv({ path: resolve(packageRoot, ".env"), processEnv: environment, quiet: true });

export default definePrismaConfig({
  orm: definePostgresConfig({
    contract: "prisma/contract.prisma",
    output: resolve(packageRoot, "src/generated"),
    migrations: {
      dir: "prisma/migrations",
    },
    db: {
      connection: environment["DATABASE_URL"],
    },
  }),
});
