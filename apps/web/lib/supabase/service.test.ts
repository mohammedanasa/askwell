import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// "server-only" throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

const createClient = vi.fn<(...args: unknown[]) => unknown>(() => ({
  kind: "client",
}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const { createServiceClient } = await import("./service");

beforeEach(() => {
  createClient.mockClear();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://dev.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createServiceClient", () => {
  it("uses the secret key and never persists or refreshes sessions", () => {
    createServiceClient();
    expect(createClient).toHaveBeenCalledWith(
      "https://dev.supabase.co",
      "sb_secret_test",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
  });

  it("builds a new client per call", () => {
    createServiceClient();
    createServiceClient();
    expect(createClient).toHaveBeenCalledTimes(2);
  });

  it("throws the named error when the secret key is missing", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(createServiceClient).toThrow("SUPABASE_SECRET_KEY");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("throws the named error when the URL is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(createServiceClient).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
});
