/**
 * The query parameters AWS Studio reads to prefill its WebSockets page: Studio
 * connects to local-ws-dev-server in Development and to the deployed API Gateway
 * stage in Production. Kept in step with LAUNCH_URL_PARAMS in
 * framework-studio/src/websockets/launch.ts.
 */
const LAUNCH_URL_PARAMS = {
  local: "localWsUrl",
  apiGateway: "apiGatewayWsUrl",
} as const;

export interface WebSocketEndpoints {
  /** VITE_LOCAL_WS_URL. Empty or absent leaves Studio's own default. */
  readonly local?: string;
  /** VITE_API_GATEWAY_WS_URL. Empty or absent leaves Studio's own default. */
  readonly apiGateway?: string;
}

/**
 * The Studio WebSockets link with each configured endpoint in its query. The token, when
 * given, goes in the fragment, which is never sent with the request and which
 * Studio clears on load.
 */
export function studioWebSocketsUrl(
  studioUrl: string,
  endpoints: WebSocketEndpoints,
  token?: string,
): string {
  const destination = new URL("/websockets", studioUrl);
  for (const [key, param] of Object.entries(LAUNCH_URL_PARAMS)) {
    const value = endpoints[key as keyof WebSocketEndpoints]?.trim();
    if (value) destination.searchParams.set(param, value);
  }
  if (token) destination.hash = new URLSearchParams({ token }).toString();
  return destination.toString();
}
