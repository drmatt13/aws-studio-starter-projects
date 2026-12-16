import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import {
  createProjectMutation,
  deleteProjectMutation,
  projectsQuery,
  setProjectArchivedMutation,
} from "#/api/projects/operations";
import { GraphQLRequestError } from "#/api/graphql/client";
import Button from "#/components/Button";

/**
 * The `Project` table, end to end: list query, create mutation, and an
 * owner-scoped update and deletion. This is the worked example
 * `docs/DATA-FEATURES.md` describes, kept as real code so the
 * documentation cannot drift from it.
 *
 * Unlike the rest of this page it owns its own loading and error states: it is
 * not part of the layout route's guarantee, so a failure here should degrade to
 * a message rather than take the page down.
 */
function errorMessage(error: unknown): string {
  // The resolver's `extensions.code` survives the transport, so the UI can say
  // something specific instead of echoing a raw server string.
  if (error instanceof GraphQLRequestError) {
    switch (error.code) {
      case "NOT_FOUND":
        return "That project no longer exists.";
      case "BAD_USER_INPUT":
        return error.message;
      default:
        break;
    }
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function ProjectsPanel() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const projects = useQuery(projectsQuery);
  const createProject = useMutation(createProjectMutation);
  const setArchived = useMutation(setProjectArchivedMutation);
  const deleteProject = useMutation(deleteProjectMutation);

  const failure =
    projects.error ??
    createProject.error ??
    setArchived.error ??
    deleteProject.error;

  function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed || createProject.isPending) return;
    const notes = description.trim();

    createProject.mutate(
      { data: { name: trimmed, ...(notes ? { description: notes } : {}) } },
      { onSuccess: () => { setName(""); setDescription(""); } },
    );
  }

  return (
    <section className="card mt-4">
      <h2 className="text-sm font-semibold">Projects</h2>
      <p className="mt-1.5 text-sm text-muted">
        A second table wired all the way through: Prisma contract, repository,
        GraphQL schema, generated types, and React Query.
      </p>

      <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={(event) => {
        event.preventDefault();
        handleCreate();
      }}>
        <input
          className="compact-field min-w-48 flex-1 rounded-lg px-3 py-2 text-sm dark:bg-ink/5"
          aria-label="Project name"
          placeholder="New project name"
          value={name}
          disabled={createProject.isPending}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          className="compact-field min-w-48 flex-1 rounded-lg px-3 py-2 text-sm dark:bg-ink/5"
          aria-label="Project description"
          placeholder="Description (optional)"
          value={description}
          maxLength={500}
          disabled={createProject.isPending}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Button
          text={createProject.isPending ? "Creating..." : "Create"}
          icon="plus"
          submit
          disabled={createProject.isPending || name.trim().length === 0}
        />
      </form>

      {failure ? (
        <p role="alert" className="mt-4 text-sm text-[var(--danger-ink)] dark:text-red-600">{errorMessage(failure)}</p>
      ) : null}

      {projects.isPending ? (
        <p className="mt-4 text-sm text-muted">Loading projects...</p>
      ) : null}

      {projects.data?.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No projects yet.</p>
      ) : null}

      <ul className="mt-4 space-y-2">
        {projects.data?.map((project) => (
          <li
            key={project.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-inset px-3 py-2"
          >
            <div className="min-w-0">
              <p className={`text-sm wrap-anywhere ${project.archived ? "text-muted line-through" : ""}`}>
                {project.name}
              </p>
              {project.description ? (
                <p className="mt-0.5 text-sm wrap-anywhere text-muted">{project.description}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button
                text={project.archived ? "Unarchive" : "Archive"}
                style="secondary"
                onClick={() =>
                  setArchived.mutate({
                    id: project.id,
                    archived: !project.archived,
                  })
                }
                disabled={setArchived.isPending || deleteProject.isPending}
              />
              <Button
                text={
                  deleteProject.isPending &&
                  deleteProject.variables?.id === project.id
                    ? "Deleting..."
                    : "Delete"
                }
                style="secondary"
                onClick={() => deleteProject.mutate({ id: project.id })}
                disabled={deleteProject.isPending || setArchived.isPending}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
