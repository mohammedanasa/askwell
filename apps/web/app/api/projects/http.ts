// Small response helpers shared by the project route handlers. Not a route.
import type { ApiError, ApiErrorCode } from "@askwell/shared";

export function errorResponse(code: ApiErrorCode, message: string, status: number): Response {
  const body: ApiError = { error: { code, message } };
  return Response.json(body, { status });
}

export function validationError(message = "Invalid request"): Response {
  return errorResponse("validation_error", message, 400);
}

export function notFound(): Response {
  return errorResponse("not_found", "Project not found", 404);
}

/** Logs the cause on the server and returns a generic 500 (no detail leaks). */
export function internalError(where: string, cause: unknown): Response {
  console.error(`${where} failed`, cause);
  return errorResponse("internal", "Something went wrong", 500);
}

/** The request body as JSON, or `undefined` if it isn't valid JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** The first issue of a failed zod parse, as a short message. */
export function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Invalid request";
}
