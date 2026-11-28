import { describe, expect, it } from "vitest";

describe("widget stub", () => {
  it("loads without throwing", async () => {
    await expect(import("./widget")).resolves.toBeDefined();
  });
});
