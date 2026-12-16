import type { CognitoStack } from "../../cdk-app/lib/app/cognito-stack";
import { stack } from "aws-studio/config";

export const cognito = stack<CognitoStack>({
  tags: { area: "auth" },
});
