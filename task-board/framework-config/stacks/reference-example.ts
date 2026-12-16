import type { ReferenceExampleStack } from "../../cdk-app/lib/app/reference-example-stack";
import { stack } from "aws-studio/config";

export const referenceExamples = stack<ReferenceExampleStack>({
  tags: { area: "examples" },
});
