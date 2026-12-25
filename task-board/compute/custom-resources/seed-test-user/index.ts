import { resourceAttributeKey, type CustomResourceEvent } from "aws-studio/config";
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { frameworkRepositoryRoot, readAuthoredInputs } from "aws-studio/config/source";
import { LOCAL_PRIMARY_DATABASE_URL, readLocalResourceManifest } from "aws-studio/local";
import { localTestAccountInputs } from "../../../cdk-app/framework-inputs";
import { inputs } from "../../../framework-config/inputs";
import { stacks } from "../../../framework-config/stacks";
import { provisionTestUser } from "../../../packages/database/scripts/provision-test-user.js";

async function testPassword(exportedArn: string | undefined): Promise<string | undefined> {
  const arn = process.env.LOCAL_TEST_USER_PASSWORD_ARN;
  if (arn !== exportedArn) throw new Error("Re-export the development secret binding.");
  if (!arn) {
    // A development export made before this hook existed has no password ARN.
    // Resolve the same dev-only catalog secret locally until the next export.
    return localTestAccountInputs(readAuthoredInputs(frameworkRepositoryRoot(), {
      FRAMEWORK_MODE: "dev",
    })).LOCAL_TEST_USER_PASSWORD;
  }
  const client = new SecretsManagerClient({});
  try {
    return (await client.send(new GetSecretValueCommand({ SecretId: arn }))).SecretString;
  } finally {
    client.destroy();
  }
}

export async function lambdaHandler(event: CustomResourceEvent): Promise<void> {
  if (event.mode !== "dev" || event.operation !== "create") return;
  if (process.env.PRIMARY_DATABASE_URL !== LOCAL_PRIMARY_DATABASE_URL) {
    throw new Error("Expected the exported development pool and local Compose database.");
  }
  const manifest = readLocalResourceManifest(frameworkRepositoryRoot());
  const poolId = process.env.USER_POOL_ID;
  if (!manifest || !poolId || manifest.attributes[resourceAttributeKey(stacks.cognito.userPool.userPoolId)] !== poolId) {
    throw new Error("Expected the exported development pool and local Compose database.");
  }
  await provisionTestUser({
    inputs: {
      LOCAL_TEST_USER_EMAIL: process.env.LOCAL_TEST_USER_EMAIL,
      LOCAL_TEST_USER_PASSWORD: await testPassword(manifest.attributes[resourceAttributeKey(inputs.testUser.password.arn)]),
    },
    deployment: manifest.deployment,
    databaseUrl: process.env.PRIMARY_DATABASE_URL,
    poolId,
    resetExisting: false,
  });
}
