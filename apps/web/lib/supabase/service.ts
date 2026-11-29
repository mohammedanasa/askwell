import "server-only";

/**
 * Service client: the secret key, acts as `service_role`, skips RLS.
 *
 * Use it ONLY after the route has checked ownership and plan on the server.
 * NEVER use it for owner reads (use `createOwnerClient()`; RLS scopes those),
 * and never with a manual owner filter in place of RLS.
 *
 * This is the only file in the repo that reads SUPABASE_SECRET_KEY.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@askwell/db";
import { requireEnv, supabaseUrl } from "./env";

export function createServiceClient(): SupabaseClient<Database> {
  const secretKey = requireEnv(
    "SUPABASE_SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY,
  );
  return createClient<Database>(supabaseUrl(), secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
