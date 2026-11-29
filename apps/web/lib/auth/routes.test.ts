import { describe, expect, it } from "vitest";
import { routeAccess } from "./routes";

describe("routeAccess", () => {
  it.each(["/dashboard", "/dashboard/", "/dashboard/billing", "/dashboard/p/abc/knowledge"])(
    "protects the dashboard page %s",
    (path) => {
      expect(routeAccess(path)).toBe("owner-page");
    },
  );

  it.each([
    "/api/projects",
    "/api/projects/123",
    "/api/projects/123/knowledge",
    "/api/knowledge",
    "/api/knowledge/upload-url",
    "/api/conversations",
    "/api/conversations/abc/messages",
  ])("protects the owner API %s", (path) => {
    expect(routeAccess(path)).toBe("owner-api");
  });

  it.each([
    "/",
    "/sign-in",
    "/sign-in/factor-one",
    "/sign-up",
    "/sign-up/verify-email-address",
    "/embed",
    "/embed/pk_123",
    "/embed?key=pk_123",
    "/api/widget/config",
    "/api/widget/chat",
    "/api/clerk/webhook",
    "/api/posthog-config",
  ])("leaves %s public", (path) => {
    expect(routeAccess(path)).toBe("public");
  });

  it("matches whole segments only", () => {
    expect(routeAccess("/dashboardx")).toBe("public");
    expect(routeAccess("/dashboards")).toBe("public");
    expect(routeAccess("/api/projectsx")).toBe("public");
  });

  it.each([
    ["/Dashboard", "owner-page"],
    ["/%64ashboard", "owner-page"],
    ["/API/Projects", "owner-api"],
    ["/api/%70rojects/1", "owner-api"],
  ] as const)("can't be bypassed by case or encoding: %s", (path, expected) => {
    expect(routeAccess(path)).toBe(expected);
  });
});
