import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  API_ROUTE,
  type DemoBoardRequest,
  type DemoBoardResponse,
  type DemoTask,
  type DemoTasksRequest,
  type DemoTasksResponse,
} from "@repo/api-contract";

import Button from "#/components/Button";
import { frameworkHttpApiFetch } from "#/lib/auth";

/**
 * The demo board: three Lambdas behind the root route.
 *
 * GET/POST /demo/board reads the board through the Access Graph compiled from
 * contract.prisma and lets the single signed-in user act as any project role;
 * POST /demo/tasks writes, each command authorized by the same rules. Buttons
 * stay enabled whatever the role, so the Lambda's refusal is what the demo shows.
 */

const ROLES = ["OWNER", "MANAGER", "CONTRIBUTOR", "VIEWER"] as const;
const STATUSES = ["ACTIVE", "SUSPENDED", "INVITED"] as const;
const TASK_STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const;
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

const boardKey = ["demo-board"] as const;

async function callDemo<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await frameworkHttpApiFetch(new URL(`/api${path}`, window.location.origin), {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const text = await response.text();
  let body: unknown = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { error: text };
  }
  if (!response.ok) {
    const message = (body as { error?: unknown }).error;
    throw new Error(typeof message === "string" ? message : `HTTP ${response.status}`);
  }
  return body as T;
}

const postBoard = (request: DemoBoardRequest) =>
  callDemo<DemoBoardResponse>(API_ROUTE["/demo/board"], { method: "POST", body: JSON.stringify(request) });
const postTask = (request: DemoTasksRequest) =>
  callDemo<DemoTasksResponse>(API_ROUTE["/demo/tasks"], { method: "POST", body: JSON.stringify(request) });

function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "ok" | "bad" | "warn" }) {
  const tones = {
    plain: "bg-surface text-muted dark:bg-ink/5",
    ok: "chip-ok dark:bg-emerald-500/10 dark:text-emerald-300",
    bad: "chip-bad dark:bg-red-500/10 dark:text-red-300",
    warn: "chip-warn dark:bg-amber-500/15 dark:text-amber-300",
  } as const;
  return <span className={`rounded-md px-2 py-0.5 font-mono text-xs ${tones[tone]}`}>{children}</span>;
}

export default function DemoBoardPanel() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("MEDIUM");
  const [confidential, setConfidential] = useState(false);

  const board = useQuery({
    queryKey: boardKey,
    queryFn: () => callDemo<DemoBoardResponse>(API_ROUTE["/demo/board"]),
  });

  const membership = useMutation({
    mutationFn: postBoard,
    onSuccess: (data) => queryClient.setQueryData(boardKey, data),
  });
  const task = useMutation({
    mutationFn: postTask,
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKey }),
  });

  const current = board.data?.board ?? null;
  const busy = membership.isPending || task.isPending;
  const failure = board.error ?? membership.error ?? task.error;

  function setMembership(role: (typeof ROLES)[number], status: (typeof STATUSES)[number]) {
    task.reset();
    membership.mutate({ action: "setMembership", role, status });
  }

  function update(item: DemoTask, changes: Omit<Extract<DemoTasksRequest, { action: "update" }>, "action" | "id">) {
    task.mutate({ action: "update", id: item.id, ...changes });
  }

  return (
    <section className="card mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Demo board · Access Graph</h2>
          <p className="mt-1.5 text-sm text-muted">
            Project → members → tasks. Every read and write goes through Lambdas that
            evaluate the <code>/// @access</code> rules in contract.prisma.
          </p>
        </div>
        <Button
          text={membership.isPending && membership.variables?.action === "reset" ? "Resetting..." : current ? "Reset board" : "Create demo board"}
          icon="reset"
          style={current ? "secondary" : "primary"}
          onClick={() => { task.reset(); membership.mutate({ action: "reset" }); }}
          disabled={busy}
        />
      </div>

      {failure ? <p role="alert" className="alert alert-bad mt-4">{failure.message}</p> : null}
      {board.isPending ? <p className="mt-4 text-sm text-muted">Loading board...</p> : null}
      {board.data && !current ? (
        <p className="mt-4 text-sm text-muted">No demo board yet. Create one to seed six tasks, two of them confidential.</p>
      ) : null}

      {current ? (
        <>
          <div className="mt-5 rounded-lg border border-line p-3">
            <p className="text-xs font-medium tracking-wider text-muted uppercase">Act as</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  disabled={busy}
                  aria-pressed={current.membership.role === role}
                  onClick={() => setMembership(role, current.membership.status)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs transition light:disabled:cursor-not-allowed light:disabled:opacity-55 ${
                    current.membership.role === role
                      ? "bg-selection text-accent light:inset-ring light:inset-ring-accent dark:bg-brand dark:text-white"
                      : "bg-inset hover:bg-selection dark:hover:bg-ink/10"
                  }`}
                >
                  {role}
                </button>
              ))}
              <select
                aria-label="Membership status"
                className="compact-field rounded-lg px-2 py-1.5 font-mono text-xs dark:bg-ink/5"
                value={current.membership.status}
                disabled={busy}
                onChange={(event) => setMembership(current.membership.role, event.target.value as (typeof STATUSES)[number])}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Chip tone={current.roles.length ? "ok" : "bad"}>
                resolved roles: {current.roles.length ? current.roles.join(", ") : "none"}
              </Chip>
              <Chip tone={current.can.createTask ? "ok" : "bad"}>create: {String(current.can.createTask)}</Chip>
              <Chip tone={current.can.seeConfidential ? "ok" : "bad"}>seeConfidential: {String(current.can.seeConfidential)}</Chip>
              {current.hiddenTaskCount > 0 ? <Chip tone="warn">{current.hiddenTaskCount} task(s) hidden by rules</Chip> : null}
              {!current.projectVisible ? <Chip tone="bad">project not visible</Chip> : null}
            </div>
          </div>

          <form
            className="mt-4 flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!title.trim()) return;
              task.mutate(
                { action: "create", title: title.trim(), priority, confidential },
                { onSuccess: () => { setTitle(""); setConfidential(false); } },
              );
            }}
          >
            <input
              className="compact-field min-w-48 flex-1 rounded-lg px-3 py-2 text-sm dark:bg-ink/5"
              aria-label="Task title"
              placeholder="New task title"
              value={title}
              maxLength={200}
              disabled={busy}
              onChange={(event) => setTitle(event.target.value)}
            />
            <select
              aria-label="Priority"
              className="compact-field rounded-lg px-2 py-2 text-sm dark:bg-ink/5"
              value={priority}
              disabled={busy}
              onChange={(event) => setPriority(event.target.value as (typeof PRIORITIES)[number])}
            >
              {PRIORITIES.map((value) => <option key={value}>{value}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={confidential} disabled={busy} onChange={(event) => setConfidential(event.target.checked)} />
              Confidential
            </label>
            <Button text={task.isPending && task.variables?.action === "create" ? "Adding..." : "Add task"} icon="plus" submit disabled={busy || !title.trim()} />
          </form>

          {current.tasks.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No tasks visible to this role.</p>
          ) : null}

          <ul className="mt-4 space-y-2">
            {current.tasks.map((item) => (
              <li key={item.id} className="rounded-lg bg-inset px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`text-sm wrap-anywhere ${item.status === "DONE" ? "text-muted line-through" : ""}`}>{item.title}</p>
                    {item.details ? <p className="mt-0.5 text-xs text-muted">{item.details}</p> : null}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Chip>{item.priority}</Chip>
                      {item.confidential ? <Chip tone="warn">confidential</Chip> : null}
                      {item.completedAt ? <Chip tone="ok">done {new Date(item.completedAt).toLocaleTimeString()}</Chip> : null}
                      <Chip tone={item.can.update ? "ok" : "bad"}>update {item.can.update ? "✓" : "✗"}</Chip>
                      <Chip tone={item.can.delete ? "ok" : "bad"}>delete {item.can.delete ? "✓" : "✗"}</Chip>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Status of ${item.title}`}
                      className="compact-field rounded-lg px-2 py-1.5 font-mono text-xs dark:bg-surface"
                      value={item.status}
                      disabled={busy}
                      onChange={(event) => update(item, { status: event.target.value as (typeof TASK_STATUSES)[number] })}
                    >
                      {TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}
                    </select>
                    <Button
                      text={task.isPending && task.variables?.action === "delete" && task.variables.id === item.id ? "Deleting..." : "Delete"}
                      style="secondary"
                      onClick={() => task.mutate({ action: "delete", id: item.id })}
                      disabled={busy}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
