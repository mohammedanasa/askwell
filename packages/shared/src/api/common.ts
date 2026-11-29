import { z } from "zod";

export const API_ERROR_CODES = [
  "unauthorized",
  "forbidden",
  "not_found",
  "validation_error",
  "plan_limit",
  "payment_required",
  "rate_limited",
  "quota_exceeded",
  "blocked",
  "internal",
] as const;
export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

/** Body of every error response: `{ error: { code, message } }`. */
export const ApiErrorSchema = z.object({
  error: z.object({ code: ApiErrorCodeSchema, message: z.string() }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

/** ISO 8601 timestamp, as Postgres/supabase-js returns it (offset allowed). */
export const IsoDateSchema = z.iso.datetime({ offset: true });

export const UuidSchema = z.uuid();

/** Route params with a single `:id` (project, knowledge source, conversation). */
export const IdParamsSchema = z.object({ id: UuidSchema });
export type IdParams = z.infer<typeof IdParamsSchema>;

/** A project's public key: `pk_` + random. Identifies a project only. */
export const PublicKeySchema = z.string().regex(/^pk_[A-Za-z0-9_-]{8,128}$/, "Invalid public key");
