// PATCH/DELETE /api/projects/:id (project.md §6.3, §8 "Owner").
// Owner client only: RLS lets an owner rename (`name` only) and delete their
// own projects. Someone else's ID affects no row, so it looks exactly like a
// missing one (404), and never reveals that the project exists.
import { auth } from "@clerk/nextjs/server";
import {
  IdParamsSchema,
  RenameProjectInputSchema,
  type DeleteProjectResponse,
  type RenameProjectResponse,
} from "@askwell/shared";
import { unauthorizedResponse } from "../../../../lib/auth/unauthorized";
import { PROJECT_COLUMNS, toProject } from "../../../../lib/projects";
import { createOwnerClient } from "../../../../lib/supabase/owner";
import { firstIssue, internalError, notFound, readJson, validationError } from "../http";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  const { userId } = await auth();
  if (!userId) return unauthorizedResponse();

  const idParams = IdParamsSchema.safeParse(await params);
  if (!idParams.success) return validationError("Invalid project ID");
  const input = RenameProjectInputSchema.safeParse(await readJson(request));
  if (!input.success) return validationError(firstIssue(input.error));

  try {
    const { data, error } = await createOwnerClient()
      .from("projects")
      .update({ name: input.data.name })
      .eq("id", idParams.data.id)
      .select(PROJECT_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) return notFound();

    const body: RenameProjectResponse = { project: toProject(data) };
    return Response.json(body);
  } catch (cause) {
    return internalError("PATCH /api/projects/:id", cause);
  }
}

export async function DELETE(_request: Request, { params }: Context): Promise<Response> {
  const { userId } = await auth();
  if (!userId) return unauthorizedResponse();

  const idParams = IdParamsSchema.safeParse(await params);
  if (!idParams.success) return validationError("Invalid project ID");

  try {
    // The widget config, knowledge and conversations go with it (ON DELETE CASCADE).
    const { data, error } = await createOwnerClient()
      .from("projects")
      .delete()
      .eq("id", idParams.data.id)
      .select("id");
    if (error) throw error;
    if (data.length === 0) return notFound();

    const body: DeleteProjectResponse = { id: idParams.data.id };
    return Response.json(body);
  } catch (cause) {
    return internalError("DELETE /api/projects/:id", cause);
  }
}
