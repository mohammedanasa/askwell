import { describe, expect, it } from "vitest";
import { activeHref } from "./nav-items";

describe("activeHref", () => {
  it("marks Projects on /dashboard", () => {
    expect(activeHref("/dashboard")).toBe("/dashboard");
  });

  it("marks Billing on billing pages, not Projects", () => {
    expect(activeHref("/dashboard/billing")).toBe("/dashboard/billing");
    expect(activeHref("/dashboard/billing/plans")).toBe("/dashboard/billing");
  });

  it("marks nothing outside the dashboard", () => {
    expect(activeHref("/")).toBeUndefined();
  });
});
