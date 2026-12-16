import { authenticated } from "aws-studio/runtime/auth";
import { jsonResponse } from "aws-studio/runtime/http";

/** Answers 200 for a valid session; `authenticated` answers everything else. */
export const lambdaHandler = authenticated(async () =>
  jsonResponse(200, { success: true }),
);
