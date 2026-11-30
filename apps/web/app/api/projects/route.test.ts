import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient, resultQueue, type Call } from "./test-fakes";

const log: Call[] = [];
const owner = resultQueue();
const service = resultQueue();
let userId: string | null = "user_a";

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => {
    log.push({ client: "clerk", method: "auth", args: [] });
    return { userId };
  }),
}));
vi.mock("../../../lib/supabase/owner", () => ({
  createOwnerClient: () => fakeClient("owner", log, owner.next),
}));
vi.mock("../../../lib/supabase/service", () => ({
  createServiceClient: () => fakeClient("service", log, service.next),
}));
const ensureAccount = vi.fn(async (id: string) => {
  log.push({ client: "accounts", method: "ensureAccount", args: [id] });
});
vi.mock("../../../lib/accounts", () => ({ ensureAccount }));

const { GET, POST } = await import("./route");

const ROW = {
  id: "0b5a7c1e-3f4d-4e6a-9b8c-2d1e0f9a8b7c",
  name: "Docs site",
  public_key: "pk_abcdefghijklmnopqrstuvwxyz012345",
  messages_used: 0,
  period_start: "2026-11-30T00:00:00+00:00",
  created_at: "2026-11-30T12:00:00+00:00",
};
const OLDER = {
  ...ROW,
  id: "1c6b8d2f-4a5e-4f7b-8c9d-3e2f1a0b9c8d",
  name: "Old",
  created_at: "2026-11-01T00:00:00+00:00",
};

function post(body: unknown): Promise<Response> {
  return POST(
    new Request("https://app.test/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const rpcCalls = () => log.filter((c) => c.client === "service" && c.method === "rpc");

beforeEach(() => {
  log.length = 0;
  owner.clear();
  service.clear();
  ensureAccount.mockClear();
  userId = "user_a";
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/projects", () => {
  it("lists the caller's projects through the owner client, newest first", async () => {
    owner.push({ data: [ROW, OLDER], error: null });
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.projects.map((p: { name: string }) => p.name)).toEqual(["Docs site", "Old"]);
    expect(body.projects[0]).toEqual({
      id: ROW.id,
      name: "Docs site",
      publicKey: ROW.public_key,
      messagesUsed: 0,
      periodStart: ROW.period_start,
      createdAt: ROW.created_at,
    });
    expect(log).toContainEqual({
      client: "owner",
      method: "order",
      args: ["created_at", { ascending: false }],
    });
    expect(log.some((c) => c.client === "service")).toBe(false);
  });

  it("returns 401 when signed out, without touching the database", async () => {
    userId = null;
    const res = await GET();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: { code: "unauthorized", message: expect.any(String) },
    });
    expect(log.some((c) => c.client === "owner" || c.client === "service")).toBe(false);
  });

  it("returns 500 without leaking the database error", async () => {
    owner.push({ data: null, error: { code: "42P01", message: "secret detail" } });
    const res = await GET();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret detail");
  });
});

describe("POST /api/projects", () => {
  it("creates a project: auth, ensureAccount, plan read, then create_project", async () => {
    owner.push({ data: { plan: "free" }, error: null });
    service.push({ data: ROW, error: null });

    const res = await post({ name: "Docs site" });
    expect(res.status).toBe(201);
    expect((await res.json()).project).toMatchObject({ id: ROW.id, publicKey: ROW.public_key });

    const order = log.map((c) => `${c.client}.${c.method}`);
    const authAt = order.indexOf("clerk.auth");
    const ensureAt = order.indexOf("accounts.ensureAccount");
    const planAt = order.findIndex((s, i) => s === "owner.from" && log[i]?.args[0] === "accounts");
    const rpcAt = order.indexOf("service.rpc");
    expect(authAt).toBe(0);
    expect(ensureAt).toBeGreaterThan(authAt);
    expect(planAt).toBeGreaterThan(ensureAt);
    expect(rpcAt).toBeGreaterThan(planAt);
    expect(order.indexOf("service.from")).toBe(-1);

    expect(ensureAccount).toHaveBeenCalledWith("user_a");
    const [name, args] = rpcCalls()[0]!.args as [string, Record<string, unknown>];
    expect(name).toBe("create_project");
    expect(args).toMatchObject({ p_owner_id: "user_a", p_name: "Docs site", p_max_projects: 1 });
    expect(args.p_public_key).toMatch(/^pk_[A-Za-z0-9_-]{32}$/);
  });

  it("passes the Pro limit for a Pro owner", async () => {
    owner.push({ data: { plan: "pro" }, error: null });
    service.push({ data: ROW, error: null });
    expect((await post({ name: "Docs site" })).status).toBe(201);
    expect((rpcCalls()[0]!.args[1] as Record<string, unknown>).p_max_projects).toBe(5);
  });

  it("treats a missing account row as free, after calling ensureAccount", async () => {
    owner.push({ data: null, error: null });
    service.push({ data: ROW, error: null });
    expect((await post({ name: "Docs site" })).status).toBe(201);
    expect(ensureAccount).toHaveBeenCalledTimes(1);
    expect((rpcCalls()[0]!.args[1] as Record<string, unknown>).p_max_projects).toBe(1);
  });

  it("returns 402 plan_limit when create_project raises AW001", async () => {
    owner.push({ data: { plan: "free" }, error: null });
    service.push({ data: null, error: { code: "AW001", message: "plan_limit" } });
    const res = await post({ name: "Second" });
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({
      error: {
        code: "plan_limit",
        message: "Your free plan allows 1 project. Upgrade to add more.",
      },
    });
  });

  it("retries once with a fresh key on a public_key clash", async () => {
    owner.push({ data: { plan: "free" }, error: null });
    service.push({ data: null, error: { code: "23505", message: "duplicate key" } });
    service.push({ data: ROW, error: null });
    const res = await post({ name: "Docs site" });
    expect(res.status).toBe(201);
    const keys = rpcCalls().map((c) => (c.args[1] as Record<string, string>).p_public_key);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("gives up after the one retry and returns 500", async () => {
    owner.push({ data: { plan: "free" }, error: null });
    const clash = { data: null, error: { code: "23505", message: "duplicate key" } };
    service.push(clash, clash);
    const res = await post({ name: "Docs site" });
    expect(res.status).toBe(500);
    expect(rpcCalls()).toHaveLength(2);
  });

  it.each([
    ["an empty name", { name: "   " }],
    ["a missing name", {}],
    ["a name that's too long", { name: "x".repeat(101) }],
    ["extra keys", { name: "ok", owner_id: "user_b" }],
    ["invalid JSON", "{not json"],
  ])("returns 400 for %s, before any database call", async (_n, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("validation_error");
    expect(ensureAccount).not.toHaveBeenCalled();
    expect(log.some((c) => c.client === "owner" || c.client === "service")).toBe(false);
  });

  it("returns 401 when signed out, without any database call", async () => {
    userId = null;
    const res = await post({ name: "Docs site" });
    expect(res.status).toBe(401);
    expect(ensureAccount).not.toHaveBeenCalled();
    expect(log.some((c) => c.client === "owner" || c.client === "service")).toBe(false);
  });
});
