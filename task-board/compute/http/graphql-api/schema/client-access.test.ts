import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  isInputObjectType,
  isIntrospectionType,
  isObjectType,
  type GraphQLNamedType,
} from "graphql";
import { clientAccess } from "../../../../packages/database/src/generated/client-access";
import { accessSourceAttachments } from "aws-studio/database/client-access";
import { schema } from "./index";

type Model = keyof typeof clientAccess;

/**
 * Every table-backed GraphQL object type and the model its rows come from. A
 * new object type that is neither listed here nor a mutation payload fails the
 * inventory test until it is classified.
 */
const tableTypes: Readonly<Record<string, Model>> = {
  CurrentUser: "User",
  Project: "Project",
  Task: "Task",
};

/** Every input type and the model it writes. */
const inputTypes: Readonly<Record<string, Model>> = {
  CreateProjectInput: "Project",
  UpdateTaskInput: "Task",
  UpdateCurrentUserInput: "User",
};

const settings = (model: Model): Readonly<Record<string, string>> => clientAccess[model];
const named = (filter: (type: GraphQLNamedType) => boolean) =>
  Object.values(schema.getTypeMap())
    .filter((type) => !isIntrospectionType(type) && filter(type))
    .map((type) => type.name)
    .sort();

test("every object type is classified as table-backed or a payload", () => {
  const roots = new Set([schema.getQueryType()?.name, schema.getMutationType()?.name]);
  const objects = named((type) => isObjectType(type) && !roots.has(type.name));
  const unclassified = objects.filter((name) => !(name in tableTypes) && !name.endsWith("Payload"));
  assert.deepEqual(unclassified, [], "classify new object types in tableTypes");
  assert.deepEqual(
    Object.keys(tableTypes).filter((name) => !objects.includes(name)),
    [],
    "tableTypes names only types the schema defines",
  );
});

test("renamed object types for governed models declare their Access Graph binding", () => {
  const contract = readFileSync(join(__dirname, "../../../../packages/database/prisma/contract.prisma"), "utf8");
  const governed = new Set(accessSourceAttachments(contract).targets.flatMap((target) =>
    "model" in target ? [target.model] : []));
  for (const [name, model] of Object.entries(tableTypes)) {
    if (name === model || !governed.has(model)) continue;
    const type = schema.getType(name);
    assert.ok(isObjectType(type), name);
    assert.equal(type.extensions.awsStudioAccessGraphModel, model, `${name} must bind the ${model} policy`);
  }
});

test("every input type is classified by the model it writes", () => {
  assert.deepEqual(named(isInputObjectType), Object.keys(inputTypes).sort());
});

test("table-backed types never return a server-only field", () => {
  for (const [name, model] of Object.entries(tableTypes)) {
    const type = schema.getType(name);
    assert.ok(isObjectType(type), name);
    for (const field of Object.keys(type.getFields())) {
      assert.notEqual(settings(model)[field], "server-only", `${name}.${field} is server-only in contract.prisma`);
    }
  }
});

test("input types never accept a read-only or server-only field", () => {
  for (const [name, model] of Object.entries(inputTypes)) {
    const type = schema.getType(name);
    assert.ok(isInputObjectType(type), name);
    for (const field of Object.keys(type.getFields())) {
      assert.equal(settings(model)[field], undefined, `${name}.${field} is ${settings(model)[field]} in contract.prisma`);
    }
  }
});

test("models without a GraphQL type stay out of the API", () => {
  const exposed = new Set(Object.values(tableTypes));
  assert.deepEqual(
    (Object.keys(clientAccess) as Model[]).filter((model) => !exposed.has(model)).sort(),
    ["ProjectMember"],
    "exposing a model needs its row rules and field settings reviewed here first",
  );
});
