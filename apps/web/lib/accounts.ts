import { createServiceClient } from "./supabase/service";

/**
 * Makes sure the signed-in owner has an `accounts` row (project.md §6.2).
 *
 * Inserts `{ clerk_user_id, plan: "free" }` and never touches an existing row,
 * so a Pro account stays Pro: the plan is only ever changed by the billing
 * webhook (§5 "the server decides the plan").
 *
 * The service client is safe here only because the caller passes the ID from
 * Clerk's server `auth()`, never from the client, a param or a header.
 * Returns nothing: no caller input can read or shape the row.
 */
export async function ensureAccount(clerkUserId: string): Promise<void> {
  if (!clerkUserId) throw new Error("ensureAccount: missing Clerk user ID");

  const { error } = await createServiceClient()
    .from("accounts")
    .upsert(
      { clerk_user_id: clerkUserId, plan: "free" },
      { onConflict: "clerk_user_id", ignoreDuplicates: true },
    );

  if (error) {
    throw new Error(`ensureAccount: could not create the accounts row (${error.code ?? "unknown"})`, {
      cause: error,
    });
  }
}
