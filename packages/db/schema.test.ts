// Tests for supabase/migrations/*_init_schema.sql on pglite (project.md §7, §9).
import type { Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSupabasePglite, type SupabasePglite } from "./supabase-pglite";

let supa: SupabasePglite;

const A = "user_a";
const B = "user_b";
const PA = "00000000-0000-4000-8000-00000000000a"; // user_a's project
const PB = "00000000-0000-4000-8000-00000000000b"; // user_b's project
const SA_READY = "00000000-0000-4000-8000-0000000000a1";
const SA_PROCESSING = "00000000-0000-4000-8000-0000000000a2";
const SB_READY = "00000000-0000-4000-8000-0000000000b1";
const CA = "00000000-0000-4000-8000-0000000000ca";
const CB = "00000000-0000-4000-8000-0000000000cb";

/** A 1536-dim vector literal pointing mostly along axis `i`. */
function vec(i: number, j?: number, weight = 0.5): string {
  const v = new Array<number>(1536).fill(0);
  v[i] = 1;
  if (j !== undefined) v[j] = weight;
  return `[${v.join(",")}]`;
}

const TABLES = [
  "accounts",
  "projects",
  "widget_configs",
  "knowledge_sources",
  "knowledge_chunks",
  "conversations",
  "messages",
] as const;

/** A real call of each limit function (right signature), so errors are about privileges. */
const LIMIT_CALLS = {
  create_project: "select * from public.create_project('user_a', 'X', 'pk_xxxxxxxxxxxx', 5)",
  reserve_knowledge_source: `select * from public.reserve_knowledge_source('${PA}', 'X', 'text', 25)`,
  consume_message: `select * from public.consume_message('${PA}', 100)`,
  save_chat_turn: `select public.save_chat_turn('${PA}', 'v', 'q', 'a')`,
  match_chunks: `select * from public.match_chunks('${PA}', '${vec(0)}', 5)`,
} as const;
const LIMIT_FUNCTIONS = Object.keys(LIMIT_CALLS);

/** Axis 0, an optional topic axis (0.4), and seeded random noise (mulberry32). */
function noisy(seed: number, noise: number, topic?: number): string {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  const v = Array.from({ length: 1536 }, () => rand() * noise);
  v[0] = 1;
  if (topic !== undefined) v[topic] = 0.4;
  return `[${v.join(",")}]`;
}

async function rows<T>(tx: Transaction, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}

async function one<T>(tx: Transaction, sql: string, params: unknown[] = []): Promise<T> {
  const [row] = await rows<T>(tx, sql, params);
  if (!row) throw new Error("no row");
  return row;
}

const service = <T>(fn: (tx: Transaction) => Promise<T>) => supa.as({ role: "service_role" }, fn);
const owner = <T>(sub: string, fn: (tx: Transaction) => Promise<T>) =>
  supa.as({ role: "authenticated", sub }, fn);
const anon = <T>(fn: (tx: Transaction) => Promise<T>) => supa.as({ role: "anon" }, fn);

beforeAll(async () => {
  supa = await createSupabasePglite();
  await supa.db.exec(
    `
    insert into public.accounts (clerk_user_id, plan) values ('${A}', 'free'), ('${B}', 'pro'), ('user_empty', 'free');
    insert into public.projects (id, owner_id, name, public_key) values
      ('${PA}', '${A}', 'A site', 'pk_aaaaaaaaaaaa'),
      ('${PB}', '${B}', 'B site', 'pk_bbbbbbbbbbbb');
    insert into public.widget_configs (project_id) values ('${PA}'), ('${PB}');
    insert into public.knowledge_sources (id, project_id, title, type, storage_key, status) values
      ('${SA_READY}', '${PA}', 'A ready', 'text', null, 'ready'),
      ('${SA_PROCESSING}', '${PA}', 'A processing', 'pdf', 'a/doc.pdf', 'processing'),
      ('${SB_READY}', '${PB}', 'B ready', 'text', null, 'ready');
    insert into public.conversations (id, project_id, visitor_id) values
      ('${CA}', '${PA}', 'visitor_a'),
      ('${CB}', '${PB}', 'visitor_b');
    insert into public.messages (conversation_id, role, body) values
      ('${CA}', 'visitor', 'hi from a'),
      ('${CB}', 'visitor', 'hi from b');
    `,
  );
  // Chunks: A-ready matches axis 0, A-processing matches axis 0 too (must be skipped), B matches axis 0.
  await supa.db.query(
    `insert into public.knowledge_chunks (project_id, source_id, content, embedding) values
      ($1, $2, 'a ready close', $5), ($1, $2, 'a ready far', $6),
      ($1, $3, 'a processing', $5), ($4, $7, 'b ready', $5)`,
    [PA, SA_READY, SA_PROCESSING, PB, vec(0), vec(1), SB_READY],
  );
});

afterAll(async () => {
  await supa?.close();
});

describe("migration", () => {
  it("applies cleanly on an empty database", async () => {
    const tables = await supa.db.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' order by 1",
    );
    expect(tables.rows.map((r) => r.table_name)).toEqual([...TABLES].sort());
  });

  it("puts vector in the extensions schema", async () => {
    const res = await supa.db.query<{ schema: string }>(
      "select n.nspname as schema from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'vector'",
    );
    expect(res.rows[0]?.schema).toBe("extensions");
  });

  it("turns on RLS for every table", async () => {
    const res = await supa.db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(res.rows).toHaveLength(TABLES.length);
    for (const row of res.rows) expect(row.relrowsecurity, row.relname).toBe(true);
  });
});

describe("tenant isolation (authenticated)", () => {
  it.each(TABLES)("owner A sees only their own rows in %s", async (table) => {
    const [mine, total] = await Promise.all([
      owner(A, (tx) => one<{ n: number }>(tx, `select count(*)::int as n from public.${table}`)),
      service((tx) => one<{ n: number }>(tx, `select count(*)::int as n from public.${table}`)),
    ]);
    expect(mine.n).toBeGreaterThan(0);
    expect(mine.n).toBeLessThan(total.n);
  });

  it("owner A can't read any of owner B's rows", async () => {
    const leaks = await owner(A, (tx) =>
      rows(
        tx,
        `select 'accounts' from public.accounts where clerk_user_id = $1
         union all select 'projects' from public.projects where id = $2
         union all select 'widget_configs' from public.widget_configs where project_id = $2
         union all select 'knowledge_sources' from public.knowledge_sources where project_id = $2
         union all select 'knowledge_chunks' from public.knowledge_chunks where project_id = $2
         union all select 'conversations' from public.conversations where project_id = $2
         union all select 'messages' from public.messages where conversation_id = $3`,
        [B, PB, CB],
      ),
    );
    expect(leaks).toEqual([]);
  });

  it("a token without sub sees nothing", async () => {
    const n = await supa.as({ role: "authenticated" }, (tx) =>
      one<{ n: number }>(tx, "select count(*)::int as n from public.projects"),
    );
    expect(n.n).toBe(0);
  });

  it("can rename its own project", async () => {
    const renamed = await owner(A, (tx) =>
      rows<{ name: string }>(
        tx,
        "update public.projects set name = 'New' where id = $1 returning name",
        [PA],
      ),
    );
    expect(renamed).toEqual([{ name: "New" }]);
  });

  it("can't rename another owner's project", async () => {
    const renamed = await owner(A, (tx) =>
      rows(tx, "update public.projects set name = 'Hijack' where id = $1 returning id", [PB]),
    );
    expect(renamed).toEqual([]);
  });

  it.each([
    "public_key = 'pk_cccccccccccc'",
    "messages_used = 0",
    `owner_id = '${B}'`,
    "period_start = now()",
  ])("can't change other project columns: %s", async (assignment) => {
    await expect(
      owner(A, (tx) => tx.query(`update public.projects set ${assignment} where id = $1`, [PA])),
    ).rejects.toThrow(/permission denied/);
  });

  it("can delete its own project but not another owner's", async () => {
    const deleted = await owner(A, async (tx) => ({
      mine: await rows(tx, "delete from public.projects where id = $1 returning id", [PA]),
      theirs: await rows(tx, "delete from public.projects where id = $1 returning id", [PB]),
    }));
    expect(deleted).toEqual({ mine: [{ id: PA }], theirs: [] });
  });

  it.each([
    ["accounts", "insert into public.accounts (clerk_user_id) values ('user_a2')"],
    [
      "projects",
      `insert into public.projects (owner_id, name, public_key) values ('${A}', 'x', 'pk_xxxxxxxxxxxx')`,
    ],
    ["widget_configs", `insert into public.widget_configs (project_id) values ('${PA}')`],
    [
      "knowledge_sources",
      `insert into public.knowledge_sources (project_id, title, type, status) values ('${PA}', 't', 'text', 'ready')`,
    ],
    [
      "knowledge_chunks",
      `insert into public.knowledge_chunks (project_id, source_id, content, embedding) values ('${PA}', '${SA_READY}', 'c', '${vec(2)}')`,
    ],
    [
      "conversations",
      `insert into public.conversations (project_id, visitor_id) values ('${PA}', 'v')`,
    ],
    [
      "messages",
      `insert into public.messages (conversation_id, role, body) values ('${CA}', 'bot', 'x')`,
    ],
  ])("can't insert into %s", async (_table, sql) => {
    await expect(owner(A, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
  });

  const FIRST_COLUMN: Record<(typeof TABLES)[number], string> = {
    accounts: "plan",
    projects: "created_at",
    widget_configs: "label",
    knowledge_sources: "title",
    knowledge_chunks: "content",
    conversations: "visitor_id",
    messages: "body",
  };

  it.each(TABLES)("can't update other columns in %s", async (table) => {
    const col = FIRST_COLUMN[table];
    await expect(
      owner(A, (tx) => tx.query(`update public.${table} set ${col} = ${col}`)),
    ).rejects.toThrow(/permission denied/);
  });

  it.each(TABLES.filter((t) => t !== "projects"))("can't delete from %s", async (table) => {
    await expect(owner(A, (tx) => tx.query(`delete from public.${table}`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it.each(TABLES)("can't truncate %s", async (table) => {
    await expect(owner(A, (tx) => tx.query(`truncate public.${table} cascade`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it.each(Object.entries(LIMIT_CALLS))("can't execute %s", async (_fn, sql) => {
    await expect(owner(A, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
  });
});

describe("anon", () => {
  it.each(TABLES)("can't select from %s", async (table) => {
    await expect(anon((tx) => tx.query(`select * from public.${table}`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it.each([
    ...Object.entries(LIMIT_CALLS),
    ["owned_project_ids", "select private.owned_project_ids()"],
    ["owned_conversation_ids", "select private.owned_conversation_ids()"],
  ])("can't execute %s", async (_fn, sql) => {
    await expect(anon((tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
  });

  it("can't use the private schema", async () => {
    const res = await supa.db.query<{ anon: boolean; auth: boolean; svc: boolean }>(`
      select
        has_schema_privilege('anon', 'private', 'usage') as anon,
        has_schema_privilege('authenticated', 'private', 'usage') as auth,
        has_schema_privilege('service_role', 'private', 'usage') as svc
    `);
    expect(res.rows[0]).toEqual({ anon: false, auth: true, svc: false });
    await expect(anon((tx) => tx.query("select private.owned_project_ids()"))).rejects.toThrow(
      /permission denied for schema private/,
    );
  });

  it("has no table, column, sequence or function privilege (catalog check)", async () => {
    const res = await supa.db.query<{ kind: string; name: string }>(`
      select 'table' as kind, table_name as name from information_schema.role_table_grants
        where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
      union all
      select 'column', table_name || '.' || column_name from information_schema.role_column_grants
        where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
      union all
      select 'function', p.proname from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and (has_function_privilege('anon', p.oid, 'execute')
               or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.grantee = 0 and a.privilege_type = 'EXECUTE'))
      union all
      select 'sequence', c.relname from pg_class c
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
          and exists (select 1 from aclexplode(c.relacl) a where a.grantee in (0, 'anon'::regrole))
    `);
    expect(res.rows).toEqual([]);
  });

  it("future tables and functions in public don't grant anon or authenticated", async () => {
    const res = await (async () => {
      await supa.db.exec(`
        create table public.zz_future (id int);
        create function public.zz_future_fn() returns int language sql as 'select 1';
      `);
      const r = await supa.db.query<{
        t_anon: boolean;
        t_auth: boolean;
        f_anon: boolean;
        f_auth: boolean;
      }>(`
        select
          has_table_privilege('anon', 'public.zz_future', 'select') as t_anon,
          has_table_privilege('authenticated', 'public.zz_future', 'select') as t_auth,
          has_function_privilege('anon', 'public.zz_future_fn()', 'execute') as f_anon,
          has_function_privilege('authenticated', 'public.zz_future_fn()', 'execute') as f_auth
      `);
      await supa.db.exec("drop table public.zz_future; drop function public.zz_future_fn();");
      return r.rows[0];
    })();
    expect(res).toEqual({ t_anon: false, t_auth: false, f_anon: false, f_auth: false });
  });
});

describe("function definitions", () => {
  it("every function has search_path = ''; only the private helpers are SECURITY DEFINER", async () => {
    const res = await supa.db.query<{
      name: string;
      prosecdef: boolean;
      proconfig: string[] | null;
    }>(
      `select n.nspname || '.' || p.proname as name, p.prosecdef, p.proconfig
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'private') order by 1`,
    );
    expect(res.rows.map((r) => r.name)).toEqual(
      [
        ...LIMIT_FUNCTIONS.map((f) => `public.${f}`),
        "private.owned_conversation_ids",
        "private.owned_project_ids",
      ].sort(),
    );
    for (const row of res.rows) {
      expect(row.proconfig, row.name).toContain('search_path=""');
    }
    expect(res.rows.filter((r) => r.prosecdef).map((r) => r.name)).toEqual([
      "private.owned_conversation_ids",
      "private.owned_project_ids",
    ]);
  });

  it("limit functions are executable by service_role only; helpers by authenticated only", async () => {
    const res = await supa.db.query<{
      proname: string;
      anon: boolean;
      auth: boolean;
      svc: boolean;
    }>(`
      select proname,
        has_function_privilege('anon', oid, 'execute') as anon,
        has_function_privilege('authenticated', oid, 'execute') as auth,
        has_function_privilege('service_role', oid, 'execute') as svc
      from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      order by proname`);
    expect(res.rows).toHaveLength(LIMIT_FUNCTIONS.length + 2);
    for (const row of res.rows) {
      const helper = row.proname.startsWith("owned_");
      expect({ anon: row.anon, auth: row.auth, svc: row.svc }, row.proname).toEqual({
        anon: false,
        auth: helper,
        svc: !helper,
      });
    }
  });

  it("policies read the JWT once per statement (no bare auth.jwt() call)", async () => {
    const res = await supa.db.query<{ policyname: string; expr: string }>(
      `select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as expr
       from pg_policies where schemaname = 'public'`,
    );
    expect(res.rows.length).toBeGreaterThan(0);
    for (const row of res.rows) {
      const bare = row.expr.replaceAll("( SELECT auth.jwt() AS jwt)", "");
      expect(bare, row.policyname).not.toMatch(/auth\.jwt\(\)/);
      // Helpers must be the private ones (public ones print without a prefix).
      expect(row.expr, row.policyname).not.toMatch(/(?<!private\.)owned_\w+\(/);
    }
  });

  it("service_role can't truncate", async () => {
    await expect(service((tx) => tx.query("truncate public.messages"))).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("create_project", () => {
  it("creates the project with the default widget config", async () => {
    const result = await service(async (tx) => {
      const project = await one<{ id: string; owner_id: string; messages_used: number }>(
        tx,
        "select * from public.create_project($1, 'Second', 'pk_newnewnewnew', 5)",
        [B],
      );
      const config = await one(tx, "select * from public.widget_configs where project_id = $1", [
        project.id,
      ]);
      return { project, config };
    });
    expect(result.project).toMatchObject({ owner_id: B, messages_used: 0 });
    expect(result.config).toEqual({
      project_id: result.project.id,
      button_color: "#000000",
      position: "bottom-right",
      label: "Chat with us",
      animation: "fade",
      header_text: "How can we help?",
      show_badge: true,
    });
  });

  it("refuses at the plan limit with plan_limit / AW001", async () => {
    await expect(
      service((tx) =>
        tx.query("select * from public.create_project($1, 'Two', 'pk_twotwotwotwo', 1)", [A]),
      ),
    ).rejects.toMatchObject({ message: "plan_limit", code: "AW001" });
  });

  it("allows the first project on Free", async () => {
    const p = await service((tx) =>
      one<{ name: string }>(
        tx,
        "select * from public.create_project('user_empty', 'First', 'pk_firstfirst1', 1)",
      ),
    );
    expect(p.name).toBe("First");
  });

  it("refuses an unknown owner with not_found / AW002", async () => {
    await expect(
      service((tx) =>
        tx.query("select * from public.create_project('nobody', 'X', 'pk_nobodynobody', 1)"),
      ),
    ).rejects.toMatchObject({ message: "not_found", code: "AW002" });
  });
});

describe("reserve_knowledge_source", () => {
  it("files start uploading, pasted text starts processing", async () => {
    const res = await service(async (tx) => ({
      file: await one<{ status: string }>(
        tx,
        "select * from public.reserve_knowledge_source($1, 'Doc', 'pdf', 25, 'a/new.pdf')",
        [PA],
      ),
      text: await one<{ status: string }>(
        tx,
        "select * from public.reserve_knowledge_source($1, 'Note', 'text', 25)",
        [PA],
      ),
    }));
    expect(res.file.status).toBe("uploading");
    expect(res.text.status).toBe("processing");
  });

  it("counts files and texts toward the same limit", async () => {
    // PA already has 1 text + 1 pdf. A limit of 3 allows one more of either type.
    await expect(
      service(async (tx) => {
        await tx.query(
          "select * from public.reserve_knowledge_source($1, 'Third', 'md', 3, 'a/x.md')",
          [PA],
        );
        await tx.query("select * from public.reserve_knowledge_source($1, 'Fourth', 'text', 3)", [
          PA,
        ]);
      }),
    ).rejects.toMatchObject({ message: "plan_limit", code: "AW001" });
  });

  it("reclaims uploading reservations older than 2 hours", async () => {
    const res = await service(async (tx) => {
      const stale = await one<{ id: string }>(
        tx,
        "select * from public.reserve_knowledge_source($1, 'Stale', 'txt', 3, 'a/stale.txt')",
        [PA],
      );
      await tx.query(
        "update public.knowledge_sources set created_at = now() - interval '3 hours' where id = $1",
        [stale.id],
      );
      // At the limit (3) unless the stale row is reclaimed.
      const fresh = await one<{ id: string }>(
        tx,
        "select * from public.reserve_knowledge_source($1, 'Fresh', 'txt', 3, 'a/fresh.txt')",
        [PA],
      );
      const left = await rows(tx, "select id from public.knowledge_sources where id = $1", [
        stale.id,
      ]);
      return { fresh, left };
    });
    expect(res.fresh.id).toBeTruthy();
    expect(res.left).toEqual([]);
  });

  it("keeps fresh reservations and old non-uploading rows", async () => {
    await service(async (tx) => {
      await tx.query(
        "update public.knowledge_sources set created_at = now() - interval '3 hours' where id = $1",
        [SA_PROCESSING],
      );
      await tx.query(
        "select * from public.reserve_knowledge_source($1, 'Recent', 'pdf', 25, 'a/r.pdf')",
        [PA],
      );
      const n = await one<{ n: number }>(
        tx,
        "select count(*)::int as n from public.knowledge_sources where id = $1",
        [SA_PROCESSING],
      );
      expect(n.n).toBe(1);
    });
  });

  it("refuses an unknown project", async () => {
    await expect(
      service((tx) =>
        tx.query(
          "select * from public.reserve_knowledge_source(gen_random_uuid(), 'X', 'text', 3)",
        ),
      ),
    ).rejects.toMatchObject({ code: "AW002" });
  });
});

describe("consume_message", () => {
  it("counts up to the limit, then refuses without counting", async () => {
    const results = await service(async (tx) => {
      const out: { allowed: boolean; messages_used: number }[] = [];
      for (let i = 0; i < 3; i++) {
        out.push(await one(tx, "select * from public.consume_message($1, 2)", [PA]));
      }
      return out;
    });
    expect(results).toEqual([
      { allowed: true, messages_used: 1 },
      { allowed: true, messages_used: 2 },
      { allowed: false, messages_used: 2 },
    ]);
  });

  it("resets the count in a new month", async () => {
    const res = await service(async (tx) => {
      await tx.query(
        "update public.projects set messages_used = 100, period_start = date_trunc('month', now(), 'UTC') - interval '1 month' where id = $1",
        [PA],
      );
      const r = await one<{ allowed: boolean; messages_used: number }>(
        tx,
        "select * from public.consume_message($1, 100)",
        [PA],
      );
      const p = await one<{ current: boolean }>(
        tx,
        "select period_start = date_trunc('month', now(), 'UTC') as current from public.projects where id = $1",
        [PA],
      );
      return { ...r, ...p };
    });
    expect(res).toEqual({ allowed: true, messages_used: 1, current: true });
  });

  it("refuses an unknown project", async () => {
    await expect(
      service((tx) => tx.query("select * from public.consume_message(gen_random_uuid(), 100)")),
    ).rejects.toMatchObject({ code: "AW002" });
  });
});

describe("save_chat_turn", () => {
  it("creates a conversation and saves visitor then bot", async () => {
    const res = await service(async (tx) => {
      const { id } = await one<{ id: string }>(
        tx,
        "select public.save_chat_turn($1, 'v_new', 'question', 'answer') as id",
        [PA],
      );
      const conv = await one(
        tx,
        "select project_id, visitor_id from public.conversations where id = $1",
        [id],
      );
      const msgs = await rows(
        tx,
        "select role, body from public.messages where conversation_id = $1 order by created_at",
        [id],
      );
      return { conv, msgs };
    });
    expect(res.conv).toEqual({ project_id: PA, visitor_id: "v_new" });
    expect(res.msgs).toEqual([
      { role: "visitor", body: "question" },
      { role: "bot", body: "answer" },
    ]);
  });

  it("appends to an existing conversation", async () => {
    const n = await service(async (tx) => {
      await tx.query("select public.save_chat_turn($1, 'visitor_a', 'q2', 'a2', $2)", [PA, CA]);
      return one<{ n: number }>(
        tx,
        "select count(*)::int as n from public.messages where conversation_id = $1",
        [CA],
      );
    });
    expect(n.n).toBe(3);
  });

  it("refuses a conversation from another project", async () => {
    await expect(
      service((tx) =>
        tx.query("select public.save_chat_turn($1, 'visitor_b', 'q', 'a', $2)", [PA, CB]),
      ),
    ).rejects.toMatchObject({ message: "not_found", code: "AW002" });
  });

  it("refuses another visitor's conversation", async () => {
    await expect(
      service((tx) =>
        tx.query("select public.save_chat_turn($1, 'someone_else', 'q', 'a', $2)", [PA, CA]),
      ),
    ).rejects.toMatchObject({ code: "AW002" });
  });
});

describe("match_chunks", () => {
  it("returns only this project's ready chunks, closest first", async () => {
    const res = await service((tx) =>
      rows<{ content: string; source_id: string; similarity: number }>(
        tx,
        "select * from public.match_chunks($1, $2, 5)",
        [PA, vec(0)],
      ),
    );
    expect(res.map((r) => r.content)).toEqual(["a ready close", "a ready far"]);
    expect(res.every((r) => r.source_id === SA_READY)).toBe(true);
    expect(res[0]?.similarity).toBeCloseTo(1);
  });

  it("returns this project's chunks when a neighbour project crowds the index", async () => {
    const CROWD_SOURCE = "00000000-0000-4000-8000-0000000000b2";
    const result = await service(async (tx) => {
      // Start from distinct vectors only (the shared seed has exact duplicates).
      await tx.query("delete from public.knowledge_chunks");
      // Project B: 60 ready chunks closer to the query than any of A's.
      await tx.query(
        `insert into public.knowledge_sources (id, project_id, title, type, status) values ($1, $2, 'B crowd', 'text', 'ready')`,
        [CROWD_SOURCE, PB],
      );
      for (let i = 0; i < 60; i++) {
        await tx.query(
          "insert into public.knowledge_chunks (project_id, source_id, content, embedding) values ($1, $2, $3, $4)",
          [PB, CROWD_SOURCE, `b crowd ${i}`, noisy(1000 + i, 0.01)],
        );
      }
      // Project A: 5 ready chunks on one topic, further from the query.
      for (let i = 0; i < 5; i++) {
        await tx.query(
          "insert into public.knowledge_chunks (project_id, source_id, content, embedding) values ($1, $2, $3, $4)",
          [PA, SA_READY, `a extra ${i}`, noisy(2000 + i, 0.01, 1)],
        );
      }
      // Use the HNSW index, as Postgres does on a large table.
      await tx.exec("set local enable_seqscan = off; set local enable_sort = off");
      const plan = await rows<{ "QUERY PLAN": string }>(
        tx,
        `explain select c.id from public.knowledge_chunks c where c.project_id = $1
         order by c.embedding operator(extensions.<=>) $2 limit 5`,
        [PA, vec(0)],
      );
      // Without iterative scans the global top-40 is all B, so A is starved.
      await tx.exec("set local hnsw.iterative_scan = off");
      const plain = await rows(
        tx,
        `select c.id from public.knowledge_chunks c where c.project_id = $1
         order by c.embedding operator(extensions.<=>) $2 limit 5`,
        [PA, vec(0)],
      );
      const matched = await rows<{ content: string; source_id: string; similarity: number }>(
        tx,
        "select * from public.match_chunks($1, $2, 5)",
        [PA, vec(0)],
      );
      return { plan: plan.map((r) => r["QUERY PLAN"]).join("\n"), plain, matched };
    });
    expect(result.plan).toContain("knowledge_chunks_embedding_idx");
    expect(result.plain.length).toBeLessThan(5);
    expect(result.matched).toHaveLength(5);
    expect(result.matched.every((r) => r.source_id === SA_READY)).toBe(true);
    const sims = result.matched.map((r) => r.similarity);
    expect(sims).toEqual([...sims].sort((x, y) => y - x));
  });

  it("respects the match count", async () => {
    const res = await service((tx) =>
      rows(tx, "select * from public.match_chunks($1, $2, 1)", [PA, vec(0)]),
    );
    expect(res).toHaveLength(1);
  });
});

describe("cascade", () => {
  it("deleting a project removes everything below it", async () => {
    const left = await service(async (tx) => {
      await tx.query("delete from public.projects where id = $1", [PA]);
      return one<Record<string, number>>(
        tx,
        `select
          (select count(*)::int from public.widget_configs where project_id = $1) as configs,
          (select count(*)::int from public.knowledge_sources where project_id = $1) as sources,
          (select count(*)::int from public.knowledge_chunks where project_id = $1) as chunks,
          (select count(*)::int from public.conversations where project_id = $1) as conversations,
          (select count(*)::int from public.messages where conversation_id = $2) as messages`,
        [PA, CA],
      );
    });
    expect(left).toEqual({ configs: 0, sources: 0, chunks: 0, conversations: 0, messages: 0 });
  });

  it("deleting a source removes its chunks; deleting an account removes its projects", async () => {
    const left = await service(async (tx) => {
      await tx.query("delete from public.knowledge_sources where id = $1", [SA_READY]);
      await tx.query("delete from public.accounts where clerk_user_id = $1", [B]);
      return one<Record<string, number>>(
        tx,
        `select
          (select count(*)::int from public.knowledge_chunks where source_id = $1) as chunks,
          (select count(*)::int from public.projects where owner_id = $2) as projects`,
        [SA_READY, B],
      );
    });
    expect(left).toEqual({ chunks: 0, projects: 0 });
  });
});

describe("constraints", () => {
  it("accepts values at the limits", async () => {
    await service(async (tx) => {
      await tx.query(
        `update public.widget_configs set label = repeat('a', 40), header_text = repeat('b', 60), button_color = '#A1b2C3' where project_id = $1`,
        [PA],
      );
      await tx.query("update public.projects set name = repeat('a', 100) where id = $1", [PA]);
      await tx.query("update public.knowledge_sources set title = repeat('a', 200) where id = $1", [
        SA_READY,
      ]);
      await tx.query(
        "insert into public.messages (conversation_id, role, body) values ($1, 'visitor', repeat('a', 1000)), ($1, 'bot', repeat('b', 5000))",
        [CA],
      );
    });
  });

  it.each([
    ["bad plan", `insert into public.accounts (clerk_user_id, plan) values ('x', 'gold')`],
    [
      "bad position",
      `update public.widget_configs set position = 'center' where project_id = '${PA}'`,
    ],
    [
      "bad animation",
      `update public.widget_configs set animation = 'spin' where project_id = '${PA}'`,
    ],
    [
      "bad color",
      `update public.widget_configs set button_color = 'red' where project_id = '${PA}'`,
    ],
    [
      "bad source type",
      `update public.knowledge_sources set type = 'docx' where id = '${SA_PROCESSING}'`,
    ],
    ["bad status", `update public.knowledge_sources set status = 'done' where id = '${SA_READY}'`],
    [
      "file without storage key",
      `update public.knowledge_sources set storage_key = null where id = '${SA_PROCESSING}'`,
    ],
    ["bad role", `update public.messages set role = 'admin' where conversation_id = '${CA}'`],
    [
      "project name over 100",
      `update public.projects set name = repeat('a', 101) where id = '${PA}'`,
    ],
    ["empty title", `update public.knowledge_sources set title = ' ' where id = '${SA_READY}'`],
    [
      "title over 200",
      `update public.knowledge_sources set title = repeat('a', 201) where id = '${SA_READY}'`,
    ],
    [
      "label over 40",
      `update public.widget_configs set label = repeat('a', 41) where project_id = '${PA}'`,
    ],
    [
      "header over 60",
      `update public.widget_configs set header_text = repeat('a', 61) where project_id = '${PA}'`,
    ],
    [
      "empty message",
      `insert into public.messages (conversation_id, role, body) values ('${CA}', 'bot', '')`,
    ],
    [
      "visitor message over 1,000",
      `insert into public.messages (conversation_id, role, body) values ('${CA}', 'visitor', repeat('a', 1001))`,
    ],
    [
      "bot reply over 20,000",
      `insert into public.messages (conversation_id, role, body) values ('${CA}', 'bot', repeat('a', 20001))`,
    ],
    ["empty project name", `update public.projects set name = '  ' where id = '${PA}'`],
    [
      "padded project name over 100",
      `update public.projects set name = repeat(' ', 100) || 'x' where id = '${PA}'`,
    ],
    [
      "padded label over 40",
      `update public.widget_configs set label = repeat(' ', 40) || 'x' where project_id = '${PA}'`,
    ],
    [
      "padded header over 60",
      `update public.widget_configs set header_text = repeat(' ', 60) || 'x' where project_id = '${PA}'`,
    ],
    [
      "padded title over 200",
      `update public.knowledge_sources set title = repeat(' ', 200) || 'x' where id = '${SA_READY}'`,
    ],
    [
      "duplicate public key",
      `update public.projects set public_key = 'pk_bbbbbbbbbbbb' where id = '${PA}'`,
    ],
    [
      "chunk in a different project than its source",
      `insert into public.knowledge_chunks (project_id, source_id, content, embedding) values ('${PB}', '${SA_READY}', 'x', '${vec(3)}')`,
    ],
  ])("refuses %s", async (_label, sql) => {
    await expect(service((tx) => tx.query(sql))).rejects.toThrow();
  });
});
