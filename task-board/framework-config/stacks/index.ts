import { defineStacks } from "aws-studio/config";
import { cognito } from "./cognito";
import { referenceExamples } from "./reference-example";

/** Typed native references; constructors and construction order remain in CDK. */
export const stacks = defineStacks({ referenceExamples, cognito });
