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

type ArgNames<F extends FunctionName> = PublicSchema["Functions"][F]["Args"] extends never
  ? never
  : keyof PublicSchema["Functions"][F]["Args"];

const FUNCTION_ARGS: { [F in FunctionName]: Record<ArgNames<F>, true> } = {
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
    const res = await supa.db.query<{ proname: string; args: string[] | null }>(
      "select proname, proargnames as args from pg_proc where pronamespace = 'public'::regnamespace",
    );
    const actual = Object.fromEntries(
      res.rows.map((r) => [
        r.proname,
        [...(r.args ?? [])].filter((a) => a.startsWith("p_")).sort(),
      ]),
    );
    const expected = Object.fromEntries(
      Object.entries(FUNCTION_ARGS).map(([f, args]) => [f, Object.keys(args).sort()]),
    );
    expect(actual).toEqual(expected);
  });
});
