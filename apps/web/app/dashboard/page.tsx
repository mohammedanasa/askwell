import { auth } from "@clerk/nextjs/server";
import { EmptyState } from "../../components/EmptyState";
import { CreateProject } from "../../components/projects/CreateProject";
import { ProjectList } from "../../components/projects/ProjectList";
import { PROJECT_COLUMNS, toProject } from "../../lib/projects";
import { createOwnerClient } from "../../lib/supabase/owner";
import { PageTitle } from "./PageTitle";

/** The caller's projects, newest first. Owner client, so RLS scopes the read. */
async function listProjects() {
  const { data, error } = await createOwnerClient()
    .from("projects")
    .select(PROJECT_COLUMNS)
    .order("created_at", { ascending: false });
  // error.tsx shows the error state.
  if (error) throw new Error(`dashboard: projects read failed (${error.code ?? "unknown"})`);
  return data.map(toProject);
}

export default async function ProjectsPage() {
  await auth.protect();
  const projects = await listProjects();

  if (projects.length === 0) {
    return (
      <>
        <PageTitle>Projects</PageTitle>
        <EmptyState
          title="No projects yet"
          body="A project is one website with its own chat widget and knowledge. Create one to get started."
          action={<CreateProject />}
        />
      </>
    );
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <CreateProject variant="secondary" />
      </div>
      <ProjectList projects={projects} />
    </>
  );
}
