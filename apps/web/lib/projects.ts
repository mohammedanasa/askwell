import { randomBytes } from "node:crypto";
import type { Tables } from "@askwell/db";
import { ProjectSchema, type Project } from "@askwell/shared";
import { createOwnerClient } from "./supabase/owner";

/** The `projects` columns an owner sees. `owner_id` stays in the database. */
export const PROJECT_COLUMNS = "id, name, public_key, messages_used, period_start, created_at";

export type ProjectRow = Pick<
  Tables<"projects">,
  "id" | "name" | "public_key" | "messages_used" | "period_start" | "created_at"
>;

/** Maps a `projects` row (snake_case) to the camelCase `Project` contract. Extra columns are dropped. */
export function toProject(row: ProjectRow): Project {
  return ProjectSchema.parse({
    id: row.id,
    name: row.name,
    publicKey: row.public_key,
    messagesUsed: row.messages_used,
    periodStart: row.period_start,
    createdAt: row.created_at,
  });
}

/**
 * The signed-in owner's project `id`, or null if it doesn't exist or belongs
 * to someone else (RLS scopes the read, and the two cases look the same).
 * Call it before any service-client write on a project (project.md §9).
 */
export async function getOwnedProject(id: string): Promise<Project | null> {
  const { data, error } = await createOwnerClient()
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error)
    throw new Error(`getOwnedProject failed (${error.code ?? "unknown"})`, { cause: error });
  return data ? toProject(data) : null;
}

/** `pk_` + 24 random bytes as base64url (32 chars), matching `^pk_[A-Za-z0-9_-]{8,128}$`. */
export function generatePublicKey(): string {
  return `pk_${randomBytes(24).toString("base64url")}`;
}
