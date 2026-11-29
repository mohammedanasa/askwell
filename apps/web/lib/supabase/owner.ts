import "server-only";

/**
 * Owner client: the publishable key plus the signed-in owner's Clerk session
 * token, so Postgres sees role `authenticated` with `sub` = the Clerk user ID
 * and RLS scopes every read (docs/project.md §3, §7, §9).
 *
 * Use it for every owner read in server components and route handlers.
 * Create one per request: nothing is stored and no session is kept.
 */
import { auth } from "@clerk/nextjs/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@askwell/db";
import { supabasePublishableKey, supabaseUrl } from "./env";

export function createOwnerClient(): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    // Called before each request, so the token is always the current one.
    // Signed out → null → the request runs as `anon`, which gets nothing.
    async accessToken() {
      return (await auth()).getToken();
    },
  });
}
