import { auth } from "@clerk/nextjs/server";
import { ProjectsView } from "../../components/projects/ProjectsView";
import { PROJECT_COLUMNS, toProject } from "../../lib/projects";
import { createOwnerClient } from "../../lib/supabase/owner";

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
  return <ProjectsView projects={await listProjects()} />;
}
