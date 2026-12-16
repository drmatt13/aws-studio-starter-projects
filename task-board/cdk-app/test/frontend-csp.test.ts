import assert from "node:assert/strict";
import test from "node:test";
import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { FrontendWebsiteS3Stack, type FrontendWebsiteS3StackProps } from "../lib/app/frontend-website-s3-stack";

function policy(extraCspSources?: FrontendWebsiteS3StackProps["extraCspSources"]): string {
  const app = new cdk.App();
  const stack = new FrontendWebsiteS3Stack(app, "Website", {
    env: { account: "111122223333", region: "us-east-1" },
    enableCloudFront: true,
    extraCspSources,
  });
  const resources = Object.values(Template.fromStack(stack).findResources("AWS::CloudFront::ResponseHeadersPolicy"));
  return resources[0].Properties.ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy;
}

test("optional CSP sources preserve the boilerplate policy when unset", () => {
  assert.equal(policy(), [
    "default-src 'self'",
    "base-uri 'self'",
    "connect-src 'self' https://cognito-idp.us-east-1.amazonaws.com wss://*.execute-api.us-east-1.amazonaws.com",
    "font-src 'self' data:",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data: https:",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
  ].join("; "));
  assert.equal(policy({}), policy());
});

test("applications can extend individual CSP directives without changing the defaults", () => {
  const result = policy({
    connect: ["https://api.example.com"], script: ["https://scripts.example.com"],
    frame: ["https://frames.example.com"], img: ["blob:"],
  });
  assert.match(result, /connect-src 'self' .* https:\/\/api\.example\.com;/);
  assert.match(result, /script-src 'self' https:\/\/scripts\.example\.com;/);
  assert.match(result, /frame-src 'self' https:\/\/frames\.example\.com;/);
  assert.match(result, /img-src 'self' data: https: blob:;/);
  assert.ok(result.includes("frame-ancestors 'none'"));
  assert.ok(result.includes("object-src 'none'"));
});
