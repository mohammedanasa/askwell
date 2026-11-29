// packages/db/types.ts must match the migration: every table, column and function.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSupabasePglite, type SupabasePglite } from "./supabase-pglite";
import type { Database } from "./types";

type PublicSchema = Database["public"];
type TableName = keyof PublicSchema["Tables"];
type FunctionName = keyof PublicSchema["Functions"];

// Typechecking forces these to list exactly the keys in types.ts (no extras, none missing).
const TABLE_COLUMNS: { [T in TableName]: Record<keyof PublicSchema["Tables"][T]["Row"], true> } = {
  accounts: { clerk_user_id: true, created_at: true, plan: true },
  conversations: { created_at: true, id: true, project_id: true, visitor_id: true },
  knowledge_chunks: { content: true, embedding: true, id: true, project_id: true, source_id: true },
  knowledge_sources: {
    created_at: true,
    id: true,
    project_id: true,
    status: true,
    storage_key: true,
    title: true,
    type: true,
  },
  messages: { body: true, conversation_id: true, created_at: true, id: true, role: true },
  projects: {
    created_at: true,
    id: true,
    messages_used: true,
    name: true,
    owner_id: true,
    period_start: true,
    public_key: true,
  },
  widget_configs: {
    animation: true,
    button_color: true,
    header_text: true,
    label: true,
    position: true,
    project_id: true,
    show_badge: true,
  },
};

// Zero-argument functions get Record<PropertyKey, never>, so only `{}` fits.
type ArgFixture<F extends FunctionName> = [PublicSchema["Functions"][F]["Args"]] extends [never]
  ? Record<PropertyKey, never>
  : Record<keyof PublicSchema["Functions"][F]["Args"], true>;

// @ts-expect-error a zero-argument function's fixture can't list an argument.
const ZERO_ARG_EXTRA_KEY: ArgFixture<"owned_project_ids"> = { p_unused: true };
void ZERO_ARG_EXTRA_KEY;

const FUNCTION_ARGS: { [F in FunctionName]: ArgFixture<F> } = {
  consume_message: { p_limit: true, p_project_id: true },
  create_project: { p_max_projects: true, p_name: true, p_owner_id: true, p_public_key: true },
  match_chunks: { p_match_count: true, p_project_id: true, p_query_embedding: true },
  owned_conversation_ids: {},
  owned_project_ids: {},
  reserve_knowledge_source: {
    p_max_sources: true,
    p_project_id: true,
    p_storage_key: true,
    p_title: true,
    p_type: true,
  },
  save_chat_turn: {
    p_bot_body: true,
    p_conversation_id: true,
    p_project_id: true,
    p_visitor_body: true,
    p_visitor_id: true,
  },
};

let supa: SupabasePglite;

beforeAll(async () => {
  supa = await createSupabasePglite();
});

afterAll(async () => {
  await supa?.close();
});

describe("types.ts", () => {
  it("has every table and column in the migration", async () => {
    const res = await supa.db.query<{ table_name: string; column_name: string }>(
      "select table_name, column_name from information_schema.columns where table_schema = 'public' order by 1, 2",
    );
    const actual: Record<string, string[]> = {};
    for (const r of res.rows) (actual[r.table_name] ??= []).push(r.column_name);
    const expected = Object.fromEntries(
      Object.entries(TABLE_COLUMNS).map(([t, cols]) => [t, Object.keys(cols).sort()]),
    );
    expect(actual).toEqual(expected);
  });

  it("has every function and argument in the migration", async () => {
    // Input arguments only (IN, INOUT, VARIADIC; null modes = all IN), so
    // RETURNS TABLE columns are left out.
    const res = await supa.db.query<{ proname: string; args: string[] }>(
      `select p.proname,
              coalesce(
                array_agg(a.name order by a.name) filter (where a.name is not null),
                '{}'
              ) as args
       from pg_proc p
       left join lateral unnest(
         coalesce(p.proargnames, '{}'),
         coalesce(p.proargmodes::text[], array_fill('i'::text, array[cardinality(coalesce(p.proargnames, '{}'))]))
       ) as a(name, mode) on a.mode in ('i', 'b', 'v')
       where p.pronamespace = 'public'::regnamespace
       group by p.oid, p.proname`,
    );
    const names = res.rows.map((r) => r.proname);
    expect(names.length, "overloaded function names").toBe(new Set(names).size);
    const actual = Object.fromEntries(res.rows.map((r) => [r.proname, [...r.args].sort()]));
    const expected = Object.fromEntries(
      Object.entries(FUNCTION_ARGS).map(([f, args]) => [f, Object.keys(args).sort()]),
    );
    expect(actual).toEqual(expected);
  });
});
