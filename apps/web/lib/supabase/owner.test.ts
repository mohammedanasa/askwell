import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// "server-only" throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

type Options = { accessToken: () => Promise<string | null> };
const createClient = vi.fn<(url: string, key: string, options: Options) => unknown>(() => ({
  kind: "client",
}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const getToken = vi.fn<() => Promise<string | null>>();
const auth = vi.fn(async () => ({ getToken }));
vi.mock("@clerk/nextjs/server", () => ({ auth }));

const { createOwnerClient } = await import("./owner");

function lastOptions(): Options {
  const call = createClient.mock.calls.at(-1);
  if (!call) throw new Error("createClient was not called");
  return call[2];
}

beforeEach(() => {
  createClient.mockClear();
  auth.mockClear();
  getToken.mockReset();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://dev.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createOwnerClient", () => {
  it("uses the URL and the publishable key, never the secret key", () => {
    createOwnerClient();
    const [url, key] = createClient.mock.calls[0] ?? [];
    expect(url).toBe("https://dev.supabase.co");
    expect(key).toBe("sb_publishable_test");
  });

  it("passes the Clerk session token through accessToken", async () => {
    getToken.mockResolvedValue("clerk.jwt.token");
    createOwnerClient();
    await expect(lastOptions().accessToken()).resolves.toBe("clerk.jwt.token");
    expect(auth).toHaveBeenCalledTimes(1);
  });

  it("reads the token on every request, not once", async () => {
    getToken.mockResolvedValueOnce("first").mockResolvedValueOnce("second");
    createOwnerClient();
    const { accessToken } = lastOptions();
    await expect(accessToken()).resolves.toBe("first");
    await expect(accessToken()).resolves.toBe("second");
  });

  it("returns null when signed out", async () => {
    getToken.mockResolvedValue(null);
    createOwnerClient();
    await expect(lastOptions().accessToken()).resolves.toBeNull();
  });

  it("does not call Clerk until a request is made", () => {
    createOwnerClient();
    expect(auth).not.toHaveBeenCalled();
  });

  it("throws the named error when an env var is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(createOwnerClient).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "x");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(createOwnerClient).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
});
