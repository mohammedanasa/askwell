"use client";

import type { Project } from "@askwell/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageTitle } from "../../app/dashboard/PageTitle";
import { EmptyState } from "../EmptyState";
import { CreateProject } from "./CreateProject";
import { ProjectList } from "./ProjectList";

/**
 * The projects screen. `projects` is the server's list; a project just created
 * is shown straight from the POST response, without waiting for
 * `router.refresh()` to bring the server's list up to date.
 */
export function ProjectsView({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [created, setCreated] = useState<Project[]>([]);

  const known = new Set(projects.map((project) => project.id));
  const pending = created.filter((project) => !known.has(project.id));
  // Forget local copies once the server lists them, so they can't outlive a delete.
  if (pending.length !== created.length) setCreated(pending);
  const shown = [...pending, ...projects];

  function onCreated(project: Project | null) {
    if (project) setCreated((current) => [project, ...current]);
    router.refresh();
  }

  if (shown.length === 0) {
    return (
      <>
        <PageTitle>Projects</PageTitle>
        <EmptyState
          title="No projects yet"
          body="A project is one website with its own chat widget and knowledge. Create one to get started."
          action={<CreateProject onCreated={onCreated} />}
        />
      </>
    );
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <CreateProject variant="secondary" onCreated={onCreated} />
      </div>
      <ProjectList projects={shown} />
    </>
  );
}
