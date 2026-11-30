import { describe, expect, it } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "../../proxy";

const runs = (path: string) =>
  unstable_doesMiddlewareMatch({ config, url: `https://app.example${path}` });

describe("proxy matcher", () => {
  it.each([
    "/embed",
    "/embed?key=pk_x&origin=https%3A%2F%2Fshop.example",
    "/embed/anything",
    "/api/widget/config",
    "/api/widget/config?key=pk_x",
    "/api/widget/chat",
    "/api/widget",
    "/widget.js",
  ])("skips %s (no Clerk)", (path) => {
    expect(runs(path)).toBe(false);
  });

  it.each([
    "/",
    "/dashboard",
    "/dashboard/projects/1/install",
    "/sign-in",
    "/api/projects",
    "/api/projects/123",
    "/api/knowledge",
    "/api/conversations",
    "/embedx",
    "/embedded",
    "/api/widgetx",
    "/api/widgets/config",
  ])("runs on %s", (path) => {
    expect(runs(path)).toBe(true);
  });
});
