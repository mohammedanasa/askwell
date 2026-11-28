/**
 * In-memory Postgres (PGlite) that mimics the parts of Supabase our
 * migrations and RLS policies rely on. Use it for every migration, policy
 * and function test. Never run a local Supabase stack or a Docker database.
 *
 *   const db = await createSupabasePglite();
 *   await db.as({ role: "authenticated", sub: "user_a" }, (tx) => tx.query("select ..."));
 *   await db.close();
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

export type SupabaseRole = "anon" | "authenticated" | "service_role";

export interface AsOptions {
  role: SupabaseRole;
  /** The JWT `sub` claim (the Clerk user ID). */
  sub?: string;
  /** Extra JWT claims merged into `request.jwt.claims`. */
  claims?: Record<string, unknown>;
}

export interface SupabasePglite {
  /** Superuser connection (like the SQL editor). Bypasses RLS. */
  db: PGlite;
  /** Run `fn` in a transaction as `role`, with the given JWT claims. Rolled back afterwards. */
  as<T>(options: AsOptions, fn: (tx: Transaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface CreateOptions {
  /** Folder of migration files. Defaults to `<repo>/supabase/migrations`. */
  migrationsDir?: string;
  /** Skip applying migrations (an empty Supabase-like database). */
  skipMigrations?: boolean;
}

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MIGRATIONS_DIR = path.resolve(here, "../../supabase/migrations");

// The subset of Supabase's bootstrap our migrations depend on.
const SUPABASE_STUBS = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;

  create schema if not exists auth;
  create schema if not exists extensions;
  grant usage on schema auth to anon, authenticated, service_role;
  grant usage on schema extensions to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;

  -- Same as Supabase: claims come from the request's JWT.
  create or replace function auth.jwt() returns jsonb
    language sql stable
    set search_path = ''
  as $$
    select coalesce(
      nullif(current_setting('request.jwt.claims', true), ''),
      '{}'
    )::jsonb
  $$;

  create or replace function auth.role() returns text
    language sql stable
    set search_path = ''
  as $$ select auth.jwt()->>'role' $$;

  -- Same default privileges as a Supabase project: API roles get table,
  -- sequence and function privileges in public unless a migration revokes them.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

  -- Same as Supabase: extensions live in the extensions schema, and the
  -- search path resolves unqualified names (e.g. vector) there too.
  -- PGlite is one session, so set it on the session as well as the database.
  create extension if not exists vector with schema extensions;
  do $$ begin
    execute format('alter database %I set search_path = "$user", public, extensions', current_database());
  end $$;
  set search_path = "$user", public, extensions;
`;

export async function listMigrations(dir: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return [];
  }
  return entries
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => path.join(dir, f));
}

export async function createSupabasePglite(options: CreateOptions = {}): Promise<SupabasePglite> {
  const db = await PGlite.create({ extensions: { vector } });
  await db.exec(SUPABASE_STUBS);

  if (!options.skipMigrations) {
    for (const file of await listMigrations(options.migrationsDir ?? DEFAULT_MIGRATIONS_DIR)) {
      const sql = await readFile(file, "utf8");
      try {
        await db.exec(sql);
      } catch (error) {
        throw new Error(`Migration failed: ${path.basename(file)}`, { cause: error });
      }
    }
  }

  async function as<T>(opts: AsOptions, fn: (tx: Transaction) => Promise<T>): Promise<T> {
    const claims = { ...opts.claims, role: opts.role, ...(opts.sub ? { sub: opts.sub } : {}) };
    let result: T | undefined;
    const rollback = new Error("rollback");
    try {
      await db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify(claims),
        ]);
        // Role names are a closed union, so interpolating is safe.
        await tx.exec(`set local role ${opts.role}`);
        result = await fn(tx);
        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    return result as T;
  }

  return { db, as, close: () => db.close() };
}
