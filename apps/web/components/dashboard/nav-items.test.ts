import { describe, expect, it } from "vitest";
import { activeNavHref } from "./nav-items";

describe("activeNavHref", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard/billing", "/dashboard/billing"],
    ["/dashboard/billing/invoices", "/dashboard/billing"],
    ["/dashboard/p/abc", "/dashboard"],
    ["/elsewhere", undefined],
  ])("%s → %s", (path, expected) => {
    expect(activeNavHref(path)).toBe(expected);
  });
});
