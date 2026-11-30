import "server-only";
import { IdParamsSchema, type Project } from "@askwell/shared";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getOwnedProject } from "../../../../lib/projects";

/**
 * The signed-in owner's project for this URL, or a 404. Someone else's ID, a
 * deleted project and a malformed ID all look the same. Cached per request,
 * so the layout and the page share one read (owner client, RLS-scoped).
 */
export const loadProject = cache(async (id: string): Promise<Project> => {
  const params = IdParamsSchema.safeParse({ id });
  if (!params.success) notFound();
  const project = await getOwnedProject(params.data.id);
  if (!project) notFound();
  return project;
});
