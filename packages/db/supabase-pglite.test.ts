import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSupabasePglite, type SupabasePglite } from "./supabase-pglite";

let supa: SupabasePglite;

beforeAll(async () => {
  // The helper alone, on an empty Supabase-like database (default privileges intact).
  supa = await createSupabasePglite({ skipMigrations: true });
  // Throwaway table for this test only (not a migration).
  await supa.db.exec(`
    create table public.notes (
      id serial primary key,
      owner_id text not null,
      body text not null
    );
    alter table public.notes enable row level security;
    create policy notes_owner_select on public.notes
      for select to authenticated
      using (owner_id = (select auth.jwt()->>'sub'));
    insert into public.notes (owner_id, body) values ('user_a', 'a note'), ('user_b', 'b note');
  `);
});

afterAll(async () => {
  await supa?.close();
});

describe("supabase-pglite", () => {
  it("installs vector in the extensions schema, like Supabase", async () => {
    const res = await supa.db.query<{ schema: string }>(
      "select n.nspname as schema from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'vector'",
    );
    expect(res.rows[0]?.schema).toBe("extensions");
  });

  it("resolves schema-qualified vector types and operators", async () => {
    const res = await supa.db.query<{ d: number }>(
      "select '[1,2,3]'::extensions.vector operator(extensions.<->) '[1,2,4]'::extensions.vector as d",
    );
    expect(res.rows[0]?.d).toBe(1);
  });

  it("resolves unqualified vector through the search path, as an API role too", async () => {
    const d = await supa.as({ role: "authenticated", sub: "user_a" }, async (tx) => {
      const res = await tx.query<{ d: number }>(
        "select '[1,2,3]'::vector <-> '[1,2,4]'::vector as d",
      );
      return res.rows[0]?.d;
    });
    expect(d).toBe(1);
  });

  it("works from a function with search_path = ''", async () => {
    await supa.db.exec(`
      create function public.vec_distance(a extensions.vector, b extensions.vector) returns float8
        language sql immutable set search_path = ''
      as $$ select a operator(extensions.<->) b $$;
    `);
    const res = await supa.db.query<{ d: number }>(
      "select public.vec_distance('[1,2,3]', '[1,2,4]') as d",
    );
    expect(res.rows[0]?.d).toBe(1);
  });

  it("auth.jwt() returns the claims for the current request", async () => {
    const sub = await supa.as({ role: "authenticated", sub: "user_a" }, async (tx) => {
      const res = await tx.query<{ sub: string }>("select auth.jwt()->>'sub' as sub");
      return res.rows[0]?.sub;
    });
    expect(sub).toBe("user_a");
  });

  it("user A sees only their own row, not user B's", async () => {
    const rows = await supa.as({ role: "authenticated", sub: "user_a" }, async (tx) => {
      const res = await tx.query<{ owner_id: string }>("select owner_id from public.notes");
      return res.rows;
    });
    expect(rows).toEqual([{ owner_id: "user_a" }]);
  });

  it("user B can't read user A's row by id", async () => {
    const rows = await supa.as({ role: "authenticated", sub: "user_b" }, async (tx) => {
      const res = await tx.query("select * from public.notes where owner_id = 'user_a'");
      return res.rows;
    });
    expect(rows).toEqual([]);
  });

  it("anon reads nothing (table grants exist, but no policy lets anon in)", async () => {
    const rows = await supa.as({ role: "anon" }, async (tx) => {
      const res = await tx.query("select * from public.notes");
      return res.rows;
    });
    expect(rows).toEqual([]);
  });

  it("service_role bypasses RLS", async () => {
    const count = await supa.as({ role: "service_role" }, async (tx) => {
      const res = await tx.query<{ n: number }>("select count(*)::int as n from public.notes");
      return res.rows[0]?.n;
    });
    expect(count).toBe(2);
  });

  it("as() rolls back writes", async () => {
    await supa.as({ role: "service_role" }, (tx) =>
      tx.query("insert into public.notes (owner_id, body) values ('user_c', 'temp')"),
    );
    const res = await supa.db.query<{ n: number }>("select count(*)::int as n from public.notes");
    expect(res.rows[0]?.n).toBe(2);
  });
});
