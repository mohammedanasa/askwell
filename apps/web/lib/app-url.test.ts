import { describe, expect, it } from "vitest";
import { getAppUrl } from "./app-url";

describe("getAppUrl", () => {
  it("uses NEXT_PUBLIC_APP_URL when set", () => {
    expect(
      getAppUrl({ NEXT_PUBLIC_APP_URL: "https://app.example.com", VERCEL_URL: "x.vercel.app" }),
    ).toBe("https://app.example.com");
  });

  it("drops trailing slashes and whitespace", () => {
    expect(getAppUrl({ NEXT_PUBLIC_APP_URL: " https://app.example.com// " })).toBe(
      "https://app.example.com",
    );
  });

  it("falls back to https://VERCEL_URL on Vercel", () => {
    expect(getAppUrl({ VERCEL_URL: "askwell-git-x.vercel.app" })).toBe(
      "https://askwell-git-x.vercel.app",
    );
  });

  it("ignores an empty NEXT_PUBLIC_APP_URL", () => {
    expect(getAppUrl({ NEXT_PUBLIC_APP_URL: "", VERCEL_URL: "p.vercel.app" })).toBe(
      "https://p.vercel.app",
    );
  });

  it("falls back to localhost:3000", () => {
    expect(getAppUrl({})).toBe("http://localhost:3000");
  });
});
