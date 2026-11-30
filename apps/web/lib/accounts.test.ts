import { beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory `accounts` table behind a mocked service client. The mock's
// upsert follows Postgres `insert … on conflict do nothing` when
// ignoreDuplicates is set, and records every call.
type Row = { clerk_user_id: string; plan: string };
const table = new Map<string, Row>();
const upsert = vi.fn(
  async (row: Row, options: { onConflict: string; ignoreDuplicates: boolean }) => {
    if (table.has(row.clerk_user_id) && options.ignoreDuplicates) return { error: null };
    table.set(row.clerk_user_id, { ...row });
    return { error: null };
  },
);
const from = vi.fn(() => ({ upsert }));
vi.mock("./supabase/service", () => ({ createServiceClient: () => ({ from }) }));

const { ensureAccount } = await import("./accounts");

beforeEach(() => {
  table.clear();
  upsert.mockClear();
  from.mockClear();
});

describe("ensureAccount", () => {
  it("gives a new user a free row", async () => {
    await ensureAccount("user_new");
    expect(table.get("user_new")).toEqual({ clerk_user_id: "user_new", plan: "free" });
  });

  it("leaves an existing pro row unchanged", async () => {
    table.set("user_pro", { clerk_user_id: "user_pro", plan: "pro" });
    await ensureAccount("user_pro");
    expect(table.get("user_pro")?.plan).toBe("pro");
    expect(table.size).toBe(1);
  });

  it("inserts only, on the clerk_user_id conflict target, never updating", async () => {
    await ensureAccount("user_a");
    expect(from).toHaveBeenCalledWith("accounts");
    expect(upsert).toHaveBeenCalledWith(
      { clerk_user_id: "user_a", plan: "free" },
      { onConflict: "clerk_user_id", ignoreDuplicates: true },
    );
  });

  it("uses only the ID it was given", async () => {
    await ensureAccount("user_given");
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0]?.[0].clerk_user_id).toBe("user_given");
    expect([...table.keys()]).toEqual(["user_given"]);
  });

  it("is idempotent: a second sign-in adds no row", async () => {
    await ensureAccount("user_twice");
    await ensureAccount("user_twice");
    expect(table.size).toBe(1);
  });

  it("returns nothing", async () => {
    await expect(ensureAccount("user_x")).resolves.toBeUndefined();
  });

  it("throws when the insert fails", async () => {
    upsert.mockResolvedValueOnce({ error: { code: "42501", message: "denied" } } as never);
    await expect(ensureAccount("user_y")).rejects.toThrow("could not create the accounts row (42501)");
  });

  it("rejects an empty ID without calling the database", async () => {
    await expect(ensureAccount("")).rejects.toThrow("missing Clerk user ID");
    expect(from).not.toHaveBeenCalled();
  });
});
