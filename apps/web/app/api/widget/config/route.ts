// GET /api/widget/config?key=pk_… (project.md §6.5, §8 "Public").
// Called by the loader from any customer site. The public key only identifies
// a project: it grants nothing, and the response is the plan-applied widget
// config and nothing else (no owner, project ID or plan).
import {
  DEFAULT_WIDGET_CONFIG,
  PlanSchema,
  WidgetConfigQuerySchema,
  WidgetConfigResponseSchema,
  type ApiError,
  type ApiErrorCode,
  type Plan,
} from "@askwell/shared";
import { createServiceClient } from "../../../../lib/supabase/service";
import {
  applyPlan,
  WIDGET_CONFIG_COLUMNS,
  widgetConfigFromRow,
} from "../../../../lib/widget-config";

// Any origin, no credentials (§9 CORS). no-store so a saved change shows on
// the next reload (§6.8).
const PUBLIC_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
} as const;

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: PUBLIC_HEADERS });
}

function error(code: ApiErrorCode, message: string, status: number): Response {
  const body: ApiError = { error: { code, message } };
  return json(body, status);
}

export function OPTIONS(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...PUBLIC_HEADERS,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const query = WidgetConfigQuerySchema.safeParse({
    key: new URL(request.url).searchParams.get("key") ?? undefined,
  });
  if (!query.success) return error("validation_error", "Invalid public key", 400);

  try {
    // Service client: this public route has no owner session. The project is
    // resolved from `public_key` only (§7); only the config and the owner's
    // plan are read, and neither the IDs nor the plan leave this function.
    const { data, error: dbError } = await createServiceClient()
      .from("projects")
      .select(`widget_configs (${WIDGET_CONFIG_COLUMNS}), accounts (plan)`)
      .eq("public_key", query.data.key)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!data) return error("not_found", "Unknown public key", 404);

    const parsedPlan = PlanSchema.safeParse(data.accounts?.plan);
    const plan: Plan | null = parsedPlan.success ? parsedPlan.data : null;
    const stored = data.widget_configs
      ? widgetConfigFromRow(data.widget_configs)
      : { ...DEFAULT_WIDGET_CONFIG };

    const body = WidgetConfigResponseSchema.parse({ config: applyPlan(plan, stored) });
    return json(body, 200);
  } catch (cause) {
    console.error("GET /api/widget/config failed", cause);
    return error("internal", "Something went wrong", 500);
  }
}
