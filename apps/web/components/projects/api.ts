// Client-side calls to the project routes, and how their errors are shown.
// The server decides every limit; this only reports what it said.
import { ApiErrorSchema, type ApiErrorCode } from "@askwell/shared";

export type ApiFailure = { code: ApiErrorCode | "network"; message: string };
export type ApiResult = { ok: true; data: unknown } | { ok: false; error: ApiFailure };

const GENERIC = "Something went wrong. Try again.";

/** Reads an error response into `{ code, message }`, falling back to a generic message. */
export function toFailure(status: number, body: unknown): ApiFailure {
  const parsed = ApiErrorSchema.safeParse(body);
  if (parsed.success) return parsed.data.error;
  return { code: status === 401 ? "unauthorized" : "internal", message: GENERIC };
}

/** True for the server's project-limit refusal, which gets a Billing link. */
export function isPlanLimit(error: ApiFailure): boolean {
  return error.code === "plan_limit";
}

export async function callApi(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<ApiResult> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      error: { code: "network", message: "Couldn't reach the server. Check your connection." },
    };
  }
  const data: unknown = await res.json().catch(() => undefined);
  return res.ok ? { ok: true, data } : { ok: false, error: toFailure(res.status, data) };
}
