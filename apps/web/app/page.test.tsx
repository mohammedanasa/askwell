import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { APP_NAME } from "@askwell/shared";
import { PLAN_LIMITS } from "./_landing/pricing-mock";
import Home from "./page";

const html = renderToStaticMarkup(<Home />);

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
    expect(html.match(/<li/g)).toHaveLength(3);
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
    expect(html).not.toMatch(/<(input|textarea|form|button|iframe)/);
  });
});
