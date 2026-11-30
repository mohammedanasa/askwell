import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Window as HappyWindow } from "happy-dom";
import { WIDGET_ANIMATIONS, WIDGET_POSITIONS, type WidgetConfig } from "@askwell/shared";
import { WIDGET_MESSAGE_NAMESPACE as ns } from "@askwell/shared/widget-protocol";
import {
  ANIMATIONS,
  MAX_PANEL_HEIGHT,
  MIN_PANEL_HEIGHT,
  POSITIONS,
  parseConfig,
  start,
  textColorOn,
} from "./loader";

const APP = "https://app.example";
const HOST = "https://shop.example";

const goodConfig: WidgetConfig = {
  buttonColor: "#1a2b3c",
  position: "bottom-left",
  label: "Ask us",
  animation: "slide",
  headerText: "How can we help?",
  showBadge: true,
};

type Win = Window & typeof globalThis;
let happy: HappyWindow;
let win: Win;
let doc: Document;
let warn: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let roots: ShadowRoot[];
/** Stands in for the panel iframe's window (no real page loads in tests). */
let panelWindow: { postMessage: ReturnType<typeof vi.fn> };

function addScript(
  attrs: Record<string, string> = { src: `${APP}/widget.js`, "data-key": "pk_test" },
) {
  const script = doc.createElement("script");
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  doc.body.append(script);
}

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new happy.Response(JSON.stringify(body), { status }) as unknown as Response,
  );
}

async function load(body: unknown = { config: goodConfig }, status = 200) {
  respond(body, status);
  addScript();
  await start(win);
}

const host = () => doc.querySelector("askwell-widget");
const root = () => roots[0]!;
const button = () => root().querySelector<HTMLButtonElement>("button.b")!;
const panel = () => root().querySelector<HTMLDivElement>(".p")!;
const frame = () => root().querySelector("iframe");

function send(data: unknown, from: { origin?: string; source?: unknown } = {}) {
  win.dispatchEvent(
    new happy.MessageEvent("message", {
      data,
      origin: from.origin ?? APP,
      source: (from.source ?? frame()?.contentWindow) as never,
    }) as unknown as Event,
  );
}

beforeEach(() => {
  happy = new HappyWindow({
    url: `${HOST}/products`,
    settings: { disableIframePageLoading: true },
  });
  win = happy as unknown as Win;
  doc = win.document;
  fetchMock = vi.fn<typeof fetch>();
  win.fetch = fetchMock;
  warn = vi.fn<(...args: unknown[]) => void>();
  win.console.warn = warn;
  roots = [];
  panelWindow = { postMessage: vi.fn() };
  vi.spyOn(win.HTMLIFrameElement.prototype, "contentWindow", "get").mockReturnValue(
    panelWindow as unknown as Window,
  );
  const attach = win.Element.prototype.attachShadow;
  vi.spyOn(win.Element.prototype, "attachShadow").mockImplementation(function (
    this: Element,
    init: ShadowRootInit,
  ) {
    const shadow = attach.call(this, init);
    roots.push(shadow);
    return shadow;
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await happy.happyDOM.close();
});

describe("loading", () => {
  it("fetches the config from the script's own origin with its key", async () => {
    await load();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${APP}/api/widget/config?key=pk_test`);
  });

  it.each([
    ["404", { error: { code: "not_found", message: "x" } }, 404],
    ["400 (bad key)", { error: { code: "invalid_input", message: "x" } }, 400],
    ["500", {}, 500],
    ["a bad shape", { config: { ...goodConfig, buttonColor: "red" } }, 200],
    ["no config", { ok: true }, 200],
    ["null", null, 200],
  ])("renders nothing on %s, with one warning", async (_name, body, status) => {
    await load(body, status);
    expect(host()).toBeNull();
    expect(roots).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("renders nothing on a network error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    addScript();
    await start(win);
    expect(host()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("renders nothing and skips the fetch without data-key", async () => {
    addScript({ src: `${APP}/widget.js` });
    await start(win);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(host()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a second load", async () => {
    await load();
    addScript();
    await start(win);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(doc.querySelectorAll("askwell-widget")).toHaveLength(1);
  });
});

describe("button", () => {
  it("adds one host element with a closed shadow root, and nothing else", async () => {
    respond({ config: goodConfig });
    addScript();
    const before = doc.documentElement.outerHTML;
    const sheets = doc.styleSheets.length;
    await start(win);
    expect(doc.querySelectorAll("askwell-widget")).toHaveLength(1);
    expect(host()!.shadowRoot).toBeNull(); // closed
    expect(root().mode).toBe("closed");
    expect(doc.styleSheets.length).toBe(sheets);
    // Removing the host element restores the page exactly.
    host()!.remove();
    expect(doc.documentElement.outerHTML).toBe(before);
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses the config's color, contrast text, corner, and label as text", async () => {
    await load({ config: { ...goodConfig, label: "<img src=x onerror=alert(1)>" } });
    const css = root().querySelector("style")!.textContent!;
    expect(css).toContain("background:#1a2b3c;color:#fff");
    expect(css).toMatch(/\.b,\.p\{[^}]*left:20px/);
    expect(css).toMatch(/\.b\{bottom:20px/);
    expect(button().textContent).toBe("<img src=x onerror=alert(1)>");
    expect(root().querySelector("img")).toBeNull();
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(button().type).toBe("button");
  });

  it("keeps the button on screen with a long label (ellipsis, full label still the name)", async () => {
    const label = "W".repeat(40);
    await load({ config: { ...goodConfig, label } });
    const css = root().querySelector("style")!.textContent!;
    expect(css).toMatch(/\.b\{[^}]*max-width:calc\(100vw - 40px\)/);
    expect(css).toContain(
      ".l{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    );
    expect(button().querySelector(".l")!.textContent).toBe(label);
  });

  it.each([
    ["top-right", /\.b\{top:20px/, /right:20px/],
    ["bottom-right", /\.b\{bottom:20px/, /right:20px/],
    ["top-left", /\.b\{top:20px/, /left:20px/],
  ] as const)("places the button %s", async (position, vertical, horizontal) => {
    await load({ config: { ...goodConfig, position } });
    const css = root().querySelector("style")!.textContent!;
    expect(css).toMatch(vertical);
    expect(css).toMatch(horizontal);
  });
});

describe("panel", () => {
  it("creates the iframe on the first click, with the embed URL", async () => {
    await load();
    expect(frame()).toBeNull();
    button().click();
    const url = new URL(frame()!.src);
    expect(url.origin + url.pathname).toBe(`${APP}/embed`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ key: "pk_test", origin: HOST });
    expect(frame()!.title).toBe(goodConfig.headerText);
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(panel().classList.contains("o")).toBe(true);
  });

  it("toggles closed on a second click and keeps one iframe", async () => {
    await load();
    button().click();
    button().click();
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(panel().classList.contains("o")).toBe(false);
    button().click();
    expect(root().querySelectorAll("iframe")).toHaveLength(1);
  });

  it("closes on Esc", async () => {
    await load();
    button().click();
    doc.dispatchEvent(new happy.KeyboardEvent("keydown", { key: "Escape" }) as unknown as Event);
    expect(button().getAttribute("aria-expanded")).toBe("false");
  });

  it.each(["fade", "slide", "scale"] as const)(
    "animates with %s, but not under reduced motion",
    async (animation) => {
      await load({ config: { ...goodConfig, animation } });
      const css = root().querySelector("style")!.textContent!;
      const hidden = {
        fade: "transform:none",
        slide: "transform:translateY(16px)",
        scale: "transform:scale(.95)",
      };
      expect(css).toMatch(new RegExp(`\\.p\\{[^}]*${hidden[animation].replace(/[().]/g, "\\$&")}`));
      expect(css).toContain("@media (prefers-reduced-motion:reduce){.p,.p.o{transition:none}}");
    },
  );

  it("goes full screen below 480 px", async () => {
    await load();
    const css = root().querySelector("style")!.textContent!;
    expect(css).toContain(
      "@media (max-width:479.98px){.p{inset:0;width:100%;max-width:none;height:100%",
    );
  });
});

describe("messages", () => {
  async function opened() {
    await load();
    button().click();
    return { posted: panelWindow.postMessage };
  }

  it("handles close from the panel", async () => {
    await opened();
    send({ ns, type: "close" });
    expect(button().getAttribute("aria-expanded")).toBe("false");
  });

  it.each([
    ["the wrong origin", () => ({ origin: "https://evil.example" })],
    ["the host page's origin", () => ({ origin: HOST })],
    ["the wrong source (the host window)", () => ({ source: win })],
    ["the wrong source (another window)", () => ({ source: { postMessage: vi.fn() } })],
  ])("ignores a message from %s", async (_name, from) => {
    await opened();
    send({ ns, type: "close" }, from());
    expect(button().getAttribute("aria-expanded")).toBe("true");
  });

  it.each([
    { ns: "other:v1", type: "close" },
    { ns, type: "explode" },
    { ns, type: "resize", height: -5 },
    "close",
    null,
  ])("ignores the bad message %j", async (data) => {
    await opened();
    send(data);
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(panel().style.getPropertyValue("--h")).toBe("");
  });

  it("clamps resize", async () => {
    await opened();
    send({ ns, type: "resize", height: 10 });
    expect(panel().style.getPropertyValue("--h")).toBe(`${MIN_PANEL_HEIGHT}px`);
    send({ ns, type: "resize", height: 5000 });
    expect(panel().style.getPropertyValue("--h")).toBe(`${MAX_PANEL_HEIGHT}px`);
    send({ ns, type: "resize", height: 420.4 });
    expect(panel().style.getPropertyValue("--h")).toBe("420px");
  });

  it("shows unread on the button while closed, and clears it on open", async () => {
    await opened();
    button().click(); // close
    const badge = button().querySelector<HTMLElement>(".u")!;
    expect(badge.hidden).toBe(true);
    send({ ns, type: "unread", count: 3 });
    expect(badge.hidden).toBe(false);
    expect(badge.textContent).toBe("3");
    send({ ns, type: "unread", count: 120 });
    expect(badge.textContent).toBe("99+");
    button().click();
    expect(badge.hidden).toBe(true);
  });

  it("posts open after ready, and open/closed after that, only to the app origin", async () => {
    const { posted } = await opened();
    expect(posted).not.toHaveBeenCalled(); // not ready yet
    send({ ns, type: "ready" });
    button().click();
    button().click();
    expect(posted.mock.calls).toEqual([
      [{ ns, type: "open" }, APP],
      [{ ns, type: "closed" }, APP],
      [{ ns, type: "open" }, APP],
    ]);
    for (const call of posted.mock.calls) expect(call[1]).not.toBe("*");
  });
});

describe("helpers", () => {
  it("keeps the local lists equal to the shared ones", () => {
    expect(POSITIONS).toEqual(WIDGET_POSITIONS);
    expect(ANIMATIONS).toEqual(WIDGET_ANIMATIONS);
  });

  it("accepts a full config and rejects bad fields", () => {
    expect(parseConfig({ config: goodConfig })).toEqual(goodConfig);
    for (const bad of [
      { buttonColor: "#12345" },
      { position: "middle" },
      { label: "  " },
      { label: 3 },
      { animation: "spin" },
      { headerText: null },
      { showBadge: "yes" },
    ]) {
      expect(parseConfig({ config: { ...goodConfig, ...bad } })).toBeUndefined();
    }
  });

  it.each([
    ["#000000", "#fff"],
    ["#ffffff", "#000"],
    ["#1a2b3c", "#fff"],
    ["#ffd400", "#000"],
    ["#767676", "#000"], // 4.62:1 with black vs 4.54:1 with white
    ["#757575", "#fff"],
  ])("picks %s text for %s", (bg, text) => {
    expect(textColorOn(bg)).toBe(text);
  });
});
