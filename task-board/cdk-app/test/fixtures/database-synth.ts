import { applicationVpc as fixtureVpc } from "../../../framework-config/networks/application";
import { writeFileSync } from "node:fs";
import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { defineDatabase, defineFrameworkConfig, type DatabaseDeclaration } from "aws-studio/config";
import { readAuthoredInputs } from "aws-studio/config/source";
import { stacks } from "../../../framework-config/stacks";
import { defaults } from "../../../framework-config/defaults";
import { resolveDatabaseSettings } from "aws-studio/cdk/database-settings";
import { createFrameworkDatabase } from "aws-studio/cdk/rds-stack";
import { resolveStatefulResources } from "aws-studio/deploy/stateful-resources";
import type { DatabaseReference } from "aws-studio/deploy/stateful-references";
import { SynchronousLambdaFunctionsStack } from "aws-studio/cdk/synchronous-lambda-functions-stack";
import { initializeFrameworkResources, finalizeFrameworkResources } from "aws-studio/cdk/framework-resources";

const env = { account: "111122223333", region: "us-east-1" };
const authored = JSON.parse(process.env.FRAMEWORK_DATABASE_DECLARATION ?? "{}") as Partial<Pick<DatabaseDeclaration, "subnet" | "settings">>;
const useStarterDatabase = process.env.FRAMEWORK_DATABASE_USE_STARTER === "true";
const database = useStarterDatabase
  ? (require("../../../framework-config/databases/application") as typeof import("../../../framework-config/databases/application")).applicationDatabase
  : defineDatabase({ id: "application", vpc: fixtureVpc, ...authored });
const inputs = useStarterDatabase
  ? (require("../../../framework-config/inputs") as typeof import("../../../framework-config/inputs")).inputs
  : undefined;
const config = defineFrameworkConfig({ networks: [fixtureVpc],
  stacks, database, defaults, inputs,
  http: [{
    "/verify-session": { vpc: fixtureVpc, directory: "compute/http/verify-session", methods: ["GET"], database: { readers: true } },
    "/sign-out": { vpc: fixtureVpc, directory: "compute/http/sign-out", methods: ["POST"], database: { connection: "direct" } },
  }],
  webSocket: [], events: [], services: [], tasks: [], workflows: [],
});
const app = new cdk.App({ context: { "@aws-cdk/aws-rds:setCorrectValueForDatabaseInstanceReadReplicaInstanceResourceId": true } });
initializeFrameworkResources(app, { config, mode: "prod", deployment: "example", readers: { env: {} } });
const retention = process.env.RETAIN_STATEFUL_RESOURCES === "true";
const reference = process.env.FRAMEWORK_DATABASE_REFERENCE
  ? JSON.parse(process.env.FRAMEWORK_DATABASE_REFERENCE) as DatabaseReference : undefined;
const settings = resolveDatabaseSettings({
  env: useStarterDatabase ? readAuthoredInputs() : process.env,
  getContext: key => app.node.tryGetContext(key),
  defaults: database.settings,
  inputs: database.settingsInputs,
});
createFrameworkDatabase(app, {
  env, mode: "prod", stackId: role => `example-${role}`, database,
  deployment: {
    database: settings, databaseRetention: retention, databaseBackupRetentionDays: settings.backupRetentionDays,
    stateful: resolveStatefulResources({ prod: { database: { reference } } }, "prod", retention),
  },
});
if (process.env.FRAMEWORK_DATABASE_NO_CONSUMERS !== "true") new SynchronousLambdaFunctionsStack(app, "Lambdas", { env, config, cloud: { mode: "prod" } });
finalizeFrameworkResources(app);
app.synth(); // Includes cross-stack dependency cycle validation.
writeFileSync(process.argv[2]!, JSON.stringify(Object.fromEntries(
  app.node.children.filter(cdk.Stack.isStack).map(stack => [stack.stackName, Template.fromStack(stack).toJSON()]),
)));
