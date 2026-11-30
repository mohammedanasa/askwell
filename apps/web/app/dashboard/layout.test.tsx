import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const protect = vi.fn(async () => ({ userId: "user_from_clerk" }));
vi.mock("@clerk/nextjs/server", () => ({ auth: { protect } }));
vi.mock("@clerk/nextjs", () => ({
  ClerkProvider: ({ children }: { children: ReactNode }) => children,
  UserButton: () => null,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

const ensureAccount = vi.fn<(id: string) => Promise<void>>(async () => {});
vi.mock("../../lib/accounts", () => ({ ensureAccount }));

const { default: DashboardLayout } = await import("./layout");

async function render() {
  return renderToStaticMarkup(await DashboardLayout({ children: <p>page content</p> }));
}

beforeEach(() => {
  protect.mockClear();
  ensureAccount.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("dashboard layout", () => {
  it("ensures the account for the user ID from Clerk's server auth()", async () => {
    const html = await render();
    expect(protect).toHaveBeenCalledTimes(1);
    expect(ensureAccount).toHaveBeenCalledExactlyOnceWith("user_from_clerk");
    expect(html).toContain("page content");
  });

  it("shows a friendly error instead of the page when the row can't be created", async () => {
    ensureAccount.mockRejectedValueOnce(new Error("db down"));
    const html = await render();
    expect(html).toContain('role="alert"');
    expect(html).toContain("couldn&#x27;t set up your account");
    expect(html).not.toContain("page content");
  });

  it("retries with a full page load, so the layout runs setup again", async () => {
    ensureAccount.mockRejectedValueOnce(new Error("db down"));
    const html = await render();
    expect(html).toMatch(/<form action="\/dashboard"><button type="submit"[^>]*>Try again<\/button><\/form>/);
  });
});
