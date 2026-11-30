// GET/POST /api/projects (project.md §6.3, §8 "Owner").
import { auth } from "@clerk/nextjs/server";
import {
  CreateProjectInputSchema,
  PLAN_LIMITS,
  PlanSchema,
  type CreateProjectResponse,
  type ListProjectsResponse,
  type Plan,
} from "@askwell/shared";
import { ensureAccount } from "../../../lib/accounts";
import { unauthorizedResponse } from "../../../lib/auth/unauthorized";
import { generatePublicKey, PROJECT_COLUMNS, toProject } from "../../../lib/projects";
import { createOwnerClient } from "../../../lib/supabase/owner";
import { createServiceClient } from "../../../lib/supabase/service";
import { errorResponse, firstIssue, internalError, readJson, validationError } from "./http";

/** SQLSTATE raised by `create_project` at the plan limit. */
const PLAN_LIMIT_SQLSTATE = "AW001";
/** Postgres unique_violation (here: a `public_key` clash). */
const UNIQUE_VIOLATION = "23505";

export async function GET(): Promise<Response> {
  const { userId } = await auth();
  if (!userId) return unauthorizedResponse();

  try {
    // Owner client: RLS returns the caller's projects only.
    const { data, error } = await createOwnerClient()
      .from("projects")
      .select(PROJECT_COLUMNS)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const body: ListProjectsResponse = { projects: data.map(toProject) };
    return Response.json(body);
  } catch (cause) {
    return internalError("GET /api/projects", cause);
  }
}

export async function POST(request: Request): Promise<Response> {
  const { userId } = await auth();
  if (!userId) return unauthorizedResponse();

  const input = CreateProjectInputSchema.safeParse(await readJson(request));
  if (!input.success) return validationError(firstIssue(input.error));

  try {
    // Layouts and pages render in parallel, so the accounts row may not exist
    // yet. Insert-only, keyed by the ID from Clerk's server auth().
    await ensureAccount(userId);

    const plan = await readPlan();
    const maxProjects = PLAN_LIMITS[plan].projects;

    // Service client only now: auth() and the plan read are done, and the
    // limit is enforced inside create_project under a row lock.
    const service = createServiceClient();
    const create = () =>
      service
        .rpc("create_project", {
          p_owner_id: userId,
          p_name: input.data.name,
          p_public_key: generatePublicKey(),
          p_max_projects: maxProjects,
        })
        .select(PROJECT_COLUMNS)
        .single();

    let result = await create();
    if (result.error?.code === UNIQUE_VIOLATION) result = await create();

    if (result.error?.code === PLAN_LIMIT_SQLSTATE) {
      const noun = maxProjects === 1 ? "project" : "projects";
      return errorResponse(
        "plan_limit",
        `Your ${plan} plan allows ${maxProjects} ${noun}. Upgrade to add more.`,
        402,
      );
    }
    if (result.error) throw result.error;

    const body: CreateProjectResponse = { project: toProject(result.data) };
    return Response.json(body, { status: 201 });
  } catch (cause) {
    return internalError("POST /api/projects", cause);
  }
}

/** The caller's plan, read through the owner client (RLS: own row only). No row counts as free. */
async function readPlan(): Promise<Plan> {
  const { data, error } = await createOwnerClient().from("accounts").select("plan").maybeSingle();
  if (error) throw error;
  const plan = PlanSchema.safeParse(data?.plan);
  return plan.success ? plan.data : "free";
}
