import { expect, test } from "vitest";

import { studioWebSocketsUrl } from "./studioWebSockets";

test("names both endpoints in the query and keeps the token in the fragment", () => {
  const link = new URL(studioWebSocketsUrl(
    "http://127.0.0.1:4590",
    { local: "ws://localhost:8081", apiGateway: "wss://abc.execute-api.us-east-1.amazonaws.com/prod" },
    "header.payload.signature",
  ));

  expect(link.origin).toBe("http://127.0.0.1:4590");
  expect(link.pathname).toBe("/websockets");
  expect(link.searchParams.get("localWsUrl")).toBe("ws://localhost:8081");
  expect(link.searchParams.get("apiGatewayWsUrl")).toBe("wss://abc.execute-api.us-east-1.amazonaws.com/prod");
  expect(link.searchParams.has("token")).toBe(false);
  expect(new URLSearchParams(link.hash.slice(1)).get("token")).toBe("header.payload.signature");
});

test("leaves out an endpoint this build has none for, and the fragment without a token", () => {
  const link = new URL(studioWebSocketsUrl("http://127.0.0.1:4590", { local: "ws://localhost:8081", apiGateway: " " }));

  expect([...link.searchParams.keys()]).toEqual(["localWsUrl"]);
  expect(link.hash).toBe("");
  expect(studioWebSocketsUrl("http://127.0.0.1:4590/", {})).toBe("http://127.0.0.1:4590/websockets");
});

test("uses the configured Studio origin and replaces a page, query and fragment in its base URL", () => {
  const link = new URL(studioWebSocketsUrl(
    "http://localhost:5590/deploy?profile=development#stale",
    { local: " ws://localhost:8081 ", apiGateway: "" },
  ));

  expect(link.origin).toBe("http://localhost:5590");
  expect(link.pathname).toBe("/websockets");
  expect([...link.searchParams.entries()]).toEqual([["localWsUrl", "ws://localhost:8081"]]);
  expect(link.hash).toBe("");
});
