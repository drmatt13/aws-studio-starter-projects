import { applicationVpc as applicationVpc } from "../networks/application";
import { inputs } from "../inputs";
import { stacks } from "../stacks";
import type { FrameworkCustomResources } from "aws-studio/config";

export const customResources = {
  "seed-test-user": {
    deploy: "local-only",
    vpc: applicationVpc,
    subnet: "isolated",
    database: true,
    timeoutSeconds: 30,
    environment: {
      USER_POOL_ID: stacks.cognito.userPool.userPoolId,
      LOCAL_TEST_USER_EMAIL: inputs.testUser.email,
      LOCAL_TEST_USER_PASSWORD_ARN: inputs.testUser.password.arn,
    },
  },
  "stack-hook-example": { vpc: applicationVpc, subnet: "isolated" },
} satisfies FrameworkCustomResources;
