import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { currentUserQuery } from "#/api/currentUser/operations";
import AgentCorePanel from "#/components/AgentCorePanel";
import BrokenLambdaPanel from "#/components/BrokenLambdaPanel";
import Button from "#/components/Button";
import DemoBoardPanel from "#/components/DemoBoardPanel";
import EcsServicePanel from "#/components/EcsServicePanel";
import HttpLambdaPanel from "#/components/HttpLambdaPanel";
import InvocationTestPanel from "#/components/InvocationTestPanel";
import ProjectsPanel from "#/components/ProjectsPanel";
import SecurityPanel from "#/components/SecurityPanel";
import WorkflowsPanel from "#/components/WorkflowsPanel";
import { getCognitoIdToken } from "#/lib/auth";
import logout from "#/lib/logout";
import { studioWebSocketsUrl } from "#/lib/studioWebSockets";

// The guard, the layout chrome, and every auth/loading failure state belong to
// the _authenticated layout route, so this only renders the happy path.
export const Route = createFileRoute("/_authenticated/")({
  component: App,
});

function App() {
  const navigate = useNavigate();
  const idToken = getCognitoIdToken();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [studioLinkError, setStudioLinkError] = useState<string | null>(null);
  // Studio runs on the host, independently of the local Compose WebSocket server.
  // The API Gateway endpoint exists only when its stack was deployed; the Studio
  // URL is exported only for development. Empty means absent.
  const studioUrl = (import.meta.env.VITE_STUDIO_URL as string | undefined)?.trim();
  const wsEndpoints = {
    local: (import.meta.env.VITE_LOCAL_WS_URL as string | undefined)?.trim(),
    apiGateway: (import.meta.env.VITE_API_GATEWAY_WS_URL as string | undefined)?.trim(),
  };

  // `user` is undefined only while the query is pending.
  const { data: user } = useQuery(currentUserQuery);

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      await logout();
      await navigate({
        to: "/login",
        replace: true,
        search: { email: undefined, "account-verified": undefined },
      });
    } finally {
      setIsLoggingOut(false);
    }
  }

  function openStudioWebSockets(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const token = getCognitoIdToken();
    if (!token || !studioUrl) {
      setStudioLinkError("The AWS Studio URL or your sign-in token is unavailable.");
      return;
    }

    // Studio prefills its left panel with the local server and its right
    // with the API Gateway stage from this link's query.
    window.open(studioWebSocketsUrl(studioUrl, wsEndpoints, token), "_blank", "noopener,noreferrer");
    setStudioLinkError(null);
  }

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome, {user?.firstName}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            You are signed in. This page is your starting point.
          </p>
        </div>
        <Button
          text={isLoggingOut ? "Logging out..." : "Log out"}
          style="secondary"
          onClick={handleLogout}
          disabled={isLoggingOut}
        />
      </header>

      <section className="card mt-8">
        <h2 className="text-sm font-semibold">Session</h2>
        <dl className="mt-4 space-y-4">
          <div>
            <dt className="text-xs font-medium tracking-wider text-muted uppercase">
              User ID
            </dt>
            <dd className="mt-1.5 w-max max-w-full rounded-lg bg-inset px-3 py-2 font-mono text-sm break-all">
              {user?.id}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wider text-muted uppercase">
              Cognito ID token
            </dt>
            {/* Capped and scrollable -- a JWT is long enough to eat the page. */}
            <dd className="mt-1.5 max-h-32 overflow-y-auto rounded-lg bg-inset px-3 py-2 font-mono text-xs leading-relaxed break-all">
              {idToken}
            </dd>
          </div>
        </dl>
      </section>

      {(wsEndpoints.local || wsEndpoints.apiGateway || studioUrl) && (
        <section className="card mt-4">
          <h2 className="text-sm font-semibold">WebSocket API</h2>
          <p className="mt-1.5 text-sm text-muted">
            The endpoints this build was configured with.
          </p>
          {(wsEndpoints.local || wsEndpoints.apiGateway) && (
            <dl className="mt-4 space-y-4">
              {[
                { label: "Local dev server", url: wsEndpoints.local },
                { label: "API Gateway", url: wsEndpoints.apiGateway },
              ].filter(({ url }) => url).map(({ label, url }) => (
                <div key={label}>
                  <dt className="text-xs font-medium tracking-wider text-muted uppercase">
                    {label}
                  </dt>
                  <dd className="mt-1.5 w-max max-w-full rounded-lg bg-inset px-3 py-2 font-mono text-sm break-all">
                    {url}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {studioUrl && (
            <a
              href={studioWebSocketsUrl(studioUrl, wsEndpoints)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openStudioWebSockets}
              className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3 transition light:hover:border-control-line light:hover:bg-inset dark:hover:border-brand/40"
            >
              <span>
                <span className="text-sm font-medium">WebSockets in AWS Studio</span>
                <span className="mt-0.5 block text-sm text-muted">
                  Open AWS Studio's connection and payload panels with your sign-in token,
                  prefilled with these endpoints.
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" />
            </a>
          )}
          {studioLinkError && <p role="alert" className="alert alert-bad mt-2">{studioLinkError}</p>}
        </section>
      )}

      <Link
        to="/test-route"
        className="card mt-4 flex items-center justify-between gap-4 transition light:hover:border-control-line light:hover:bg-inset dark:hover:border-brand/40"
      >
        <span>
          <span className="text-sm font-medium">Authenticated test route</span>
          <span className="mt-0.5 block text-sm text-muted">
            Check that the guard covers the whole protected subtree.
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted" />
      </Link>

      <DemoBoardPanel />

      <BrokenLambdaPanel />

      <SecurityPanel />

      <ProjectsPanel />

      <HttpLambdaPanel />

      <EcsServicePanel />

      <WorkflowsPanel />

      <InvocationTestPanel />

      <AgentCorePanel />
    </div>
  );
}
