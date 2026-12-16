#!/usr/bin/env node
import { App } from "aws-cdk-lib";
import * as path from "node:path";
import { resolveRepositoryTarget } from "aws-studio/deploy/node";

// Resolve the deployment before importing any mode-sensitive declarations.
const app = new App();
// This entry point belongs to the application; its location names the project every framework
// factory builds, wherever the framework itself is installed.
const root = path.join(__dirname, "..", "..");
process.env.FRAMEWORK_REPOSITORY_ROOT = root;
const selection = resolveRepositoryTarget({
  root,
  get: key => app.node.tryGetContext(key),
  env: process.env,
});
process.env.FRAMEWORK_MODE = selection.mode;
process.env.FRAMEWORK_INPUTS_FILE = selection.inputsFile;

// Deliberate delayed load: static imports would evaluate configuration too early.
const { configureApplication } = require("../lib/application") as typeof import("../lib/application");
configureApplication(app, selection);
