import type { ApiError } from "@askwell/shared";

/** The 401 body for signed-out callers of an owner API route. */
export const UNAUTHORIZED_BODY: ApiError = {
  error: { code: "unauthorized", message: "Sign in to use this endpoint." },
};

export function unauthorizedResponse(): Response {
  return Response.json(UNAUTHORIZED_BODY, { status: 401 });
}
