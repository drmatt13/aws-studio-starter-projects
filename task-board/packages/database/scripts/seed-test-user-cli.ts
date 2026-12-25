import { readAuthoredInputs } from "aws-studio/config/source";
import { localTestAccountInputs } from "../../../cdk-app/framework-inputs.js";
import { provisionTestUser } from "./provision-test-user.js";

// Explicit identity-setup maintenance can reset the test account password.
provisionTestUser({
  inputs: localTestAccountInputs(readAuthoredInputs(undefined, { FRAMEWORK_MODE: "dev" })),
  deployment: process.env.LOCAL_FRAMEWORK_DEPLOYMENT,
  databaseUrl: process.env.DATABASE_URL,
  poolId: process.env.USER_POOL_ID,
  resetExisting: true,
}).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Test account setup failed.");
  process.exitCode = 1;
});
