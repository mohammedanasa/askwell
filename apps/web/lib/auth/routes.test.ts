import { describe, expect, it } from "vitest";
import { ApiErrorSchema } from "@askwell/shared";
import { classifyRoute } from "./routes";
import { UNAUTHORIZED_BODY, unauthorizedResponse } from "./unauthorized";

describe("classifyRoute", () => {
  it.each(["/dashboard", "/dashboard/", "/dashboard/billing", "/Dashboard/billing"])(
    "%s is an owner page",
    (path) => expect(classifyRoute(path)).toBe("owner-page"),
  );

  it.each([
    "/api/projects",
    "/api/projects/abc",
    "/api/projects/abc/knowledge/upload-url",
    "/api/projects/abc/conversations",
    "/api/knowledge/abc",
    "/api/conversations/abc",
    "/API/Projects/",
  ])("%s is an owner API route", (path) => expect(classifyRoute(path)).toBe("owner-api"));

  it.each([
    "/",
    "/sign-in",
    "/sign-in/factor-one",
    "/sign-up",
    "/sign-up/verify-email-address",
    "/embed",
    "/embed/abc",
    "/api/widget/config",
    "/api/widget/chat",
    "/api/clerk/webhook",
    "/api/posthog-config",
  ])("%s is public", (path) => expect(classifyRoute(path)).toBe("public"));

  it("does not match lookalike prefixes", () => {
    expect(classifyRoute("/dashboards")).toBe("public");
    expect(classifyRoute("/api/projectsx")).toBe("public");
  });
});

describe("unauthorizedResponse", () => {
  it("returns 401 with an ApiError body", async () => {
    const res = unauthorizedResponse();
    expect(res.status).toBe(401);
    const body: unknown = await res.json();
    expect(ApiErrorSchema.parse(body)).toEqual(UNAUTHORIZED_BODY);
    expect(UNAUTHORIZED_BODY.error.code).toBe("unauthorized");
  });
});
