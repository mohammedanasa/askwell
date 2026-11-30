import { PublicKeySchema } from "@askwell/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Owner client mock: from("projects").select().eq().maybeSingle() resolves to `result`.
let result: { data: unknown; error: unknown } = { data: null, error: null };
const calls: unknown[][] = [];
function builder() {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "maybeSingle"]) {
    b[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return b;
    };
  }
  b.then = (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve(result).then(ok, fail);
  return b;
}
const from = vi.fn(() => builder());
vi.mock("./supabase/owner", () => ({ createOwnerClient: () => ({ from }) }));

const { generatePublicKey, getOwnedProject, toProject } = await import("./projects");

const ID = "0b5a7c1e-3f4d-4e6a-9b8c-2d1e0f9a8b7c";
const ROW = {
  id: ID,
  name: "Docs site",
  public_key: "pk_abcdefghijklmnopqrstuvwxyz012345",
  messages_used: 3,
  period_start: "2026-11-01T00:00:00+00:00",
  created_at: "2026-11-30T12:34:56.789012+00:00",
};
const PROJECT = {
  id: ID,
  name: "Docs site",
  publicKey: "pk_abcdefghijklmnopqrstuvwxyz012345",
  messagesUsed: 3,
  periodStart: "2026-11-01T00:00:00+00:00",
  createdAt: "2026-11-30T12:34:56.789012+00:00",
};

beforeEach(() => {
  result = { data: null, error: null };
  calls.length = 0;
  from.mockClear();
});

describe("toProject", () => {
  it("maps a row to the camelCase contract", () => {
    expect(toProject(ROW)).toEqual(PROJECT);
  });

  it("drops columns outside the contract, like owner_id", () => {
    const withOwner = { ...ROW, owner_id: "user_secret" };
    expect(toProject(withOwner)).not.toHaveProperty("owner_id");
    expect(JSON.stringify(toProject(withOwner))).not.toContain("user_secret");
  });
});

describe("generatePublicKey", () => {
  it("is pk_ + 32 base64url chars (24 bytes) and matches the DB check", () => {
    for (let i = 0; i < 200; i++) {
      const key = generatePublicKey();
      expect(key).toMatch(/^pk_[A-Za-z0-9_-]{32}$/);
      expect(key).toMatch(/^pk_[A-Za-z0-9_-]{8,128}$/);
      expect(PublicKeySchema.safeParse(key).success).toBe(true);
    }
  });

  it("is random", () => {
    const keys = new Set(Array.from({ length: 1000 }, generatePublicKey));
    expect(keys.size).toBe(1000);
  });
});

describe("getOwnedProject", () => {
  it("returns the project the owner client (RLS) can see", async () => {
    result = { data: ROW, error: null };
    await expect(getOwnedProject(ID)).resolves.toEqual(PROJECT);
    expect(from).toHaveBeenCalledWith("projects");
    expect(calls).toContainEqual(["eq", "id", ID]);
  });

  it("returns null when RLS hides the row (missing or someone else's)", async () => {
    await expect(getOwnedProject(ID)).resolves.toBeNull();
  });

  it("throws on a database error", async () => {
    result = { data: null, error: { code: "XX000", message: "boom" } };
    await expect(getOwnedProject(ID)).rejects.toThrow(/getOwnedProject failed/);
  });
});
