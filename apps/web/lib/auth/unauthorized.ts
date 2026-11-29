import type { ApiError } from "@askwell/shared";

/** The 401 every owner API returns to a signed-out caller. */
export function unauthorizedResponse(): Response {
  const body: ApiError = {
    error: { code: "unauthorized", message: "Sign in to use this endpoint." },
  };
  return Response.json(body, { status: 401 });
}
