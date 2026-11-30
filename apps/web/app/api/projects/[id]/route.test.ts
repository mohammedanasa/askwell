import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient, resultQueue, type Call } from "../test-fakes";

const log: Call[] = [];
const owner = resultQueue();
let userId: string | null = "user_a";

vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId })) }));
vi.mock("../../../../lib/supabase/owner", () => ({
  createOwnerClient: () => fakeClient("owner", log, owner.next),
}));
const createServiceClient = vi.fn();
vi.mock("../../../../lib/supabase/service", () => ({ createServiceClient }));

const { DELETE, PATCH } = await import("./route");

const ID = "0b5a7c1e-3f4d-4e6a-9b8c-2d1e0f9a8b7c";
const ROW = {
  id: ID,
  name: "Renamed",
  public_key: "pk_abcdefghijklmnopqrstuvwxyz012345",
  messages_used: 0,
  period_start: "2026-11-30T00:00:00+00:00",
  created_at: "2026-11-30T12:00:00+00:00",
};

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

function patch(id: string, body: unknown): Promise<Response> {
  return PATCH(
    new Request(`https://app.test/api/projects/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    ctx(id),
  );
}

function del(id: string): Promise<Response> {
  return DELETE(new Request(`https://app.test/api/projects/${id}`, { method: "DELETE" }), ctx(id));
}

beforeEach(() => {
  log.length = 0;
  owner.clear();
  userId = "user_a";
  createServiceClient.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("PATCH /api/projects/:id", () => {
  it("renames through the owner client, updating only name", async () => {
    owner.push({ data: ROW, error: null });
    const res = await patch(ID, { name: "Renamed" });
    expect(res.status).toBe(200);
    expect((await res.json()).project).toMatchObject({ id: ID, name: "Renamed" });
    expect(log).toContainEqual({ client: "owner", method: "update", args: [{ name: "Renamed" }] });
    expect(log).toContainEqual({ client: "owner", method: "eq", args: ["id", ID] });
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it("returns 404 when no row is affected (another owner's project)", async () => {
    owner.push({ data: null, error: null });
    const res = await patch(ID, { name: "Mine now" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "not_found", message: "Project not found" },
    });
  });

  it.each([
    ["a non-UUID id", "not-a-uuid", { name: "ok" }],
    ["an empty name", ID, { name: "" }],
    ["extra keys", ID, { name: "ok", public_key: "pk_stolen_key_123" }],
    ["invalid JSON", ID, "{"],
  ])("returns 400 for %s, without a database call", async (_n, id, body) => {
    const res = await patch(id, body);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("validation_error");
    expect(log).toHaveLength(0);
  });

  it("returns 401 when signed out", async () => {
    userId = null;
    const res = await patch(ID, { name: "x" });
    expect(res.status).toBe(401);
    expect(log).toHaveLength(0);
  });
});

describe("DELETE /api/projects/:id", () => {
  it("deletes through the owner client and returns the id", async () => {
    owner.push({ data: [{ id: ID }], error: null });
    const res = await del(ID);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: ID });
    expect(log).toContainEqual({ client: "owner", method: "delete", args: [] });
    expect(log).toContainEqual({ client: "owner", method: "eq", args: ["id", ID] });
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it("returns 404 when no row is affected (another owner's project)", async () => {
    owner.push({ data: [], error: null });
    const res = await del(ID);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("not_found");
  });

  it("returns 400 for a non-UUID id", async () => {
    expect((await del("123")).status).toBe(400);
    expect(log).toHaveLength(0);
  });

  it("returns 401 when signed out", async () => {
    userId = null;
    expect((await del(ID)).status).toBe(401);
    expect(log).toHaveLength(0);
  });

  it("returns 500 without leaking the database error", async () => {
    owner.push({ data: null, error: { code: "XX000", message: "secret detail" } });
    const res = await del(ID);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret detail");
  });
});
