import { input } from "aws-studio/config";

/** Target-specific RDS settings. Omitted values use the database declaration's defaults. */
export const database = {
  instanceClass: input.fromEnv("APP_DB_INSTANCE_CLASS").only("prod"),
  storageType: input.fromEnv("APP_DB_STORAGE_TYPE").enum("gp2", "gp3", "io2").only("prod"),
  allocatedStorage: input.fromEnv("APP_DB_ALLOCATED_STORAGE_GIB").only("prod"),
  maxAllocatedStorage: input.fromEnv("APP_DB_MAX_ALLOCATED_STORAGE_GIB").only("prod"),
  iops: input.fromEnv("APP_DB_STORAGE_IOPS").only("prod"),
  throughput: input.fromEnv("APP_DB_STORAGE_THROUGHPUT_MIBPS").only("prod"),
  backupRetentionDays: input.fromEnv("APP_DB_BACKUP_RETENTION_DAYS").only("prod"),
  backupWindow: input.fromEnv("APP_DB_BACKUP_WINDOW").only("prod"),
  maintenanceWindow: input.fromEnv("APP_DB_MAINTENANCE_WINDOW").only("prod"),
  multiAz: input.fromEnv("APP_DB_MULTI_AZ").enum("true", "false").only("prod"),
  readReplicaCount: input.fromEnv("APP_DB_READ_REPLICA_COUNT").only("prod"),
  readReplicaInstanceClass: input.fromEnv("APP_DB_READ_REPLICA_INSTANCE_CLASS").only("prod"),
  readReplicaMultiAz: input.fromEnv("APP_DB_READ_REPLICA_MULTI_AZ").enum("true", "false").only("prod"),
  proxyEnabled: input.fromEnv("APP_DB_PROXY_ENABLED").enum("true", "false").only("prod"),
  proxyMaxConnectionsPercent: input.fromEnv("APP_DB_PROXY_MAX_CONNECTIONS_PERCENT").only("prod"),
  proxyBorrowTimeoutSeconds: input.fromEnv("APP_DB_PROXY_BORROW_TIMEOUT_SECONDS").only("prod"),
  proxyIdleClientTimeoutSeconds: input.fromEnv("APP_DB_PROXY_IDLE_CLIENT_TIMEOUT_SECONDS").only("prod"),
  logExports: input.fromEnv("APP_DB_CLOUDWATCH_LOGS_EXPORTS").only("prod"),
  logRetentionDays: input.fromEnv("APP_DB_LOG_RETENTION_DAYS").only("prod"),
};
