import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { APP_NAME, PLAN_LIMITS } from "@askwell/shared";

// Signed out: the header's Clerk components render their signed-out children.
vi.mock("@clerk/nextjs", () => ({
  ClerkProvider: ({ children }: { children: ReactNode }) => children,
  ClerkLoading: () => null,
  ClerkFailed: () => null,
  Show: ({ when, children }: { when: string; children: ReactNode }) =>
    when === "signed-out" ? children : null,
}));

const { default: Home } = await import("./page");
const { NAV_LINKS } = await import("./_landing/Header");

const html = renderToStaticMarkup(<Home />);

/** The markup of the section with this id. */
function section(id: string): string {
  const start = html.indexOf(`<section id="${id}"`);
  return start < 0 ? "" : html.slice(start, html.indexOf("</section>", start));
}

/** The Free and Pro cells of the pricing row with this label. */
function pricingRow(label: string): string[] {
  const row = html.split("<tr").find((part) => part.includes(`>${label}</th>`)) ?? "";
  return [...row.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((match) => match[1] ?? "");
}

describe("landing page", () => {
  it.each(["hero", "how-it-works", "demo", "pricing", "install", "footer"])(
    "renders the %s section",
    (id) => {
      expect(html).toContain(`id="${id}"`);
    },
  );

  it("shows APP_NAME and sends Start free to sign-up", () => {
    expect(html).toContain(APP_NAME);
    expect(html).toMatch(/href="\/sign-up"[^>]*>Start free</);
  });

  it("shows three steps", () => {
    expect(section("how-it-works").match(/<li/g)).toHaveLength(3);
  });

  it("renders the header with the logo before the main content", () => {
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(header).toContain(`<span>${APP_NAME}</span>`);
    expect(html.indexOf("<header")).toBeLessThan(html.indexOf("<main"));
  });

  it.each(NAV_LINKS.map((link) => [link.href]))(
    "header link %s points at a section on the page",
    (href) => {
      expect(html).toContain(`<section id="${href.slice(1)}"`);
    },
  );

  it("every in-page link points at an id on the page", () => {
    const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
    expect(anchors.length).toBeGreaterThan(0);
    for (const id of anchors) expect(html).toContain(`id="${id}"`);
  });

  it.each([
    ["Projects", "projects"],
    ["Messages / month (per project)", "messagesPerMonth"],
    ["Knowledge sources (per project)", "knowledgeSources"],
  ] as const)("shows the %s limits from the mock", (label, key) => {
    expect(pricingRow(label)).toEqual([
      PLAN_LIMITS.free[key].toLocaleString("en-US"),
      PLAN_LIMITS.pro[key].toLocaleString("en-US"),
    ]);
  });

  it("shows the customization rows", () => {
    expect(pricingRow("Button color")).toEqual(["Default", "Any"]);
    expect(pricingRow("Button position")).toEqual(["Bottom right", "Any corner"]);
    expect(pricingRow("Button label")).toEqual(["Default", "Custom"]);
    expect(pricingRow("Open animation")).toEqual(["Fade", "Fade / slide / scale"]);
    expect(pricingRow("Header text")).toEqual(["Default", "Custom"]);
    expect(pricingRow("“Powered by” badge")).toEqual(["Shown", "Hidden"]);
  });

  it("renders the install snippet as text", () => {
    expect(html).toContain("&lt;script src=&quot;.../widget.js&quot;");
    expect(html).not.toContain("<script");
  });

  it("draws the demo without form controls", () => {
    expect(section("demo")).not.toMatch(/<(input|textarea|form|button|iframe)/);
  });
});
