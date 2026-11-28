import { describe, expect, it } from "vitest";
import { checkSize, MAX_WIDGET_BYTES } from "./size.ts";

describe("checkSize", () => {
  it("passes at or under the limit", () => {
    expect(checkSize(0).ok).toBe(true);
    expect(checkSize(MAX_WIDGET_BYTES).ok).toBe(true);
  });

  it("fails over the limit", () => {
    const result = checkSize(MAX_WIDGET_BYTES + 1);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/too big/);
  });
});
