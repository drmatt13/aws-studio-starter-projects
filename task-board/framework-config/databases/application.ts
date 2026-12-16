import { defineDatabase } from "aws-studio/config";
import { inputs } from "../inputs";
import { applicationVpc } from "../networks/application";

/**
 * The primary PostgreSQL database used by database: true. The framework builds
 * RDS in production. Development uses the application's Compose PostgreSQL.
 *
 * Optional APP_DB_* inputs tune a production target. The settings below supply
 * their fallback. Existing DATABASE_* overrides keep their precedence.
 */
export const applicationDatabase = defineDatabase({
  id: "application",
  tags: { area: "database" },
  vpc: applicationVpc,
  subnet: "isolated",
  engine: "postgres",
  databaseName: "app_db",
  settings: {
    engineVersion: "16",
    instanceClass: "db.t3.micro",
    storageType: "gp2",
    allocatedStorage: 20,
    maxAllocatedStorage: 100,
    backupRetentionDays: 7,
    multiAz: false,
    readReplicaCount: 0,
    proxyEnabled: false,
  },
  settingsInputs: inputs.database,
});
