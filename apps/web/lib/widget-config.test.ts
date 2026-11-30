import { DEFAULT_WIDGET_CONFIG, type WidgetConfig } from "@askwell/shared";
import { describe, expect, it } from "vitest";
import { applyPlan, widgetConfigFromRow, type WidgetConfigRow } from "./widget-config";

const CUSTOM: WidgetConfig = {
  buttonColor: "#1a2b3c",
  position: "top-left",
  label: "Ask us",
  animation: "slide",
  headerText: "Hi there",
  showBadge: false,
};

const DEFAULTS_WITH_BADGE = { ...DEFAULT_WIDGET_CONFIG, showBadge: true };

describe("applyPlan", () => {
  it("gives Free the defaults and the badge, even when stored values differ", () => {
    expect(applyPlan("free", CUSTOM)).toEqual(DEFAULTS_WITH_BADGE);
  });

  it("shows the badge for Free even if the stored defaults hide it", () => {
    expect(applyPlan("free", { ...DEFAULT_WIDGET_CONFIG, showBadge: false }).showBadge).toBe(true);
  });

  it("gives Pro the stored config", () => {
    expect(applyPlan("pro", CUSTOM)).toEqual(CUSTOM);
  });

  it("gives a missing account (null) the defaults and the badge", () => {
    expect(applyPlan(null, CUSTOM)).toEqual(DEFAULTS_WITH_BADGE);
  });

  it("returns a copy, never the stored object or the shared defaults", () => {
    expect(applyPlan("pro", CUSTOM)).not.toBe(CUSTOM);
    expect(applyPlan("free", CUSTOM)).not.toBe(DEFAULT_WIDGET_CONFIG);
  });
});

describe("widgetConfigFromRow", () => {
  const row: WidgetConfigRow = {
    button_color: "#1a2b3c",
    position: "top-left",
    label: "Ask us",
    animation: "slide",
    header_text: "Hi there",
    show_badge: false,
  };

  it("maps snake_case columns to the camelCase contract", () => {
    expect(widgetConfigFromRow(row)).toEqual(CUSTOM);
  });

  it("throws on a value outside the contract", () => {
    expect(() => widgetConfigFromRow({ ...row, position: "middle" })).toThrow();
  });
});
