import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MissingEnvError,
  requireEnv,
  supabasePublishableKey,
  supabaseUrl,
} from "./env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("requireEnv", () => {
  it("returns a set value", () => {
    expect(requireEnv("X", "value")).toBe("value");
  });

  it.each([undefined, ""])("throws naming the variable when %j", (value) => {
    expect(() => requireEnv("MY_VAR", value)).toThrow(MissingEnvError);
    expect(() => requireEnv("MY_VAR", value)).toThrow(
      "Missing environment variable: MY_VAR",
    );
  });
});

describe("supabase env readers", () => {
  it("read at call time", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://a.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_a");
    expect(supabaseUrl()).toBe("https://a.supabase.co");
    expect(supabasePublishableKey()).toBe("sb_publishable_a");
  });

  it("throw the named error when unset", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(supabaseUrl).toThrow("NEXT_PUBLIC_SUPABASE_URL");
    expect(supabasePublishableKey).toThrow(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  });
});
