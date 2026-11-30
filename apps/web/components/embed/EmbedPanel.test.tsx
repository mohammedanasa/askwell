// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  APP_NAME,
  DEFAULT_WIDGET_CONFIG,
  MAX_MESSAGE_CHARS,
  type WidgetChatInput,
  type WidgetChatResponse,
  type WidgetConfig,
} from "@askwell/shared";
import { WIDGET_MESSAGE_NAMESPACE as ns } from "@askwell/shared/widget-protocol";
import {
  COUNTER_FROM,
  EmbedPanel,
  MIN_PANEL_HEIGHT,
  SEND_ERROR,
  type EmbedDeps,
} from "./EmbedPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HOST = "https://shop.example";
const XSS = '<img src=x onerror="alert(1)">';

let container: HTMLDivElement;
let root: Root;
let parent: { postMessage: ReturnType<typeof vi.fn> };
let handlers: Set<(event: MessageEvent) => void>;
let send: ReturnType<typeof vi.fn<EmbedDeps["send"]>>;
let fetchConfig: ReturnType<typeof vi.fn<EmbedDeps["fetchConfig"]>>;

/** Renders the panel inside a fake iframe window whose URL has `search`. */
async function render(
  search = `?key=pk_test&origin=${encodeURIComponent(HOST)}`,
  config: WidgetConfig | null = DEFAULT_WIDGET_CONFIG,
) {
  fetchConfig.mockResolvedValue(config);
  const win = {
    location: { search },
    document,
    parent,
    addEventListener: (_t: string, fn: (event: MessageEvent) => void) => handlers.add(fn),
    removeEventListener: (_t: string, fn: (event: MessageEvent) => void) => handlers.delete(fn),
  } as unknown as Window;
  await act(async () => {
    root.render(<EmbedPanel deps={{ win, fetchConfig, send, visitorId: () => "visitor-1" }} />);
  });
}

/** A message from the loader (the parent window, at the host origin, unless overridden). */
async function fromLoader(data: unknown, from: { source?: unknown; origin?: string } = {}) {
  await act(async () => {
    const event = { source: from.source ?? parent, origin: from.origin ?? HOST, data };
    handlers.forEach((fn) => fn(event as unknown as MessageEvent));
  });
}

const posted = () => parent.postMessage.mock.calls.map(([message]) => message);
const textarea = () => container.querySelector("textarea")!;
const bubbles = (role: string) =>
  [...container.querySelectorAll(`[data-role="${role}"]`)].map((el) => el.textContent);

/** Types into the controlled textarea the way React sees it. */
async function type(value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(textarea(), value);
    textarea().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function press(key: string, init: KeyboardEventInit = {}) {
  await act(async () => {
    textarea().dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
    );
  });
}

/** Lets a resolved send() finish and re-render. */
const settle = () => act(async () => {});

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  parent = { postMessage: vi.fn() };
  handlers = new Set();
  send = vi.fn<EmbedDeps["send"]>(async (input: WidgetChatInput): Promise<WidgetChatResponse> => ({
    conversationId: "c1",
    reply: `echo: ${input.message}`,
  }));
  fetchConfig = vi.fn<EmbedDeps["fetchConfig"]>();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("loading", () => {
  it.each([
    ["no key", `?origin=${encodeURIComponent(HOST)}`],
    ["no origin", "?key=pk_test"],
    ["origin *", "?key=pk_test&origin=*"],
    ["an origin with a path", `?key=pk_test&origin=${encodeURIComponent(`${HOST}/page`)}`],
    ["a javascript: origin", `?key=pk_test&origin=${encodeURIComponent("javascript:alert(1)")}`],
  ])("shows Chat unavailable and posts nothing with %s", async (_name, search) => {
    await render(search);
    expect(container.textContent).toBe("Chat unavailable");
    expect(parent.postMessage).not.toHaveBeenCalled();
  });

  it("shows Chat unavailable and posts nothing for a bad key", async () => {
    await render(undefined, null);
    expect(fetchConfig).toHaveBeenCalledWith("pk_test");
    expect(container.textContent).toBe("Chat unavailable");
    expect(parent.postMessage).not.toHaveBeenCalled();
  });

  it("posts ready to the host origin only, never *", async () => {
    await render();
    expect(parent.postMessage).toHaveBeenCalledWith({ ns, type: "ready" }, HOST);
    for (const [, target] of parent.postMessage.mock.calls) expect(target).toBe(HOST);
  });

  it("shows the config's header text", async () => {
    await render(undefined, { ...DEFAULT_WIDGET_CONFIG, headerText: "Ask Acme" });
    expect(container.querySelector("h1")!.textContent).toBe("Ask Acme");
  });
});

describe("badge", () => {
  it("shows Powered by APP_NAME when showBadge (Free)", async () => {
    await render(undefined, { ...DEFAULT_WIDGET_CONFIG, showBadge: true });
    expect(container.textContent).toContain(`Powered by ${APP_NAME}`);
  });

  it("hides it when showBadge is false", async () => {
    await render(undefined, { ...DEFAULT_WIDGET_CONFIG, showBadge: false });
    expect(container.textContent).not.toContain("Powered by");
  });
});

describe("sending", () => {
  it("renders visitor and bot messages as text, never HTML", async () => {
    send.mockResolvedValueOnce({ conversationId: "c1", reply: `<b>bold</b> ${XSS}` });
    await render();
    await type(XSS);
    await press("Enter");
    await settle();
    expect(bubbles("visitor")).toEqual([XSS]);
    expect(bubbles("bot")).toEqual([`<b>bold</b> ${XSS}`]);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });

  it("Enter sends, Shift+Enter doesn't, and Enter while composing doesn't", async () => {
    await render();
    await type("line one");
    await press("Enter", { shiftKey: true });
    await press("Enter", { isComposing: true });
    expect(send).not.toHaveBeenCalled();
    await press("Enter");
    await settle();
    expect(send).toHaveBeenCalledExactlyOnceWith({
      key: "pk_test",
      visitorId: "visitor-1",
      conversationId: undefined,
      message: "line one",
    });
    expect(textarea().value).toBe("");
  });

  it("blocks empty and whitespace-only messages", async () => {
    await render();
    await press("Enter");
    await type("   \n  ");
    await press("Enter");
    expect(send).not.toHaveBeenCalled();
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
      true,
    );
  });

  it("enforces the 1,000-character limit with a counter near it", async () => {
    await render();
    expect(textarea().maxLength).toBe(MAX_MESSAGE_CHARS);
    await type("a".repeat(COUNTER_FROM - 1));
    expect(container.textContent).not.toContain(`/${MAX_MESSAGE_CHARS}`);
    await type("a".repeat(COUNTER_FROM));
    expect(container.textContent).toContain(`${COUNTER_FROM}/${MAX_MESSAGE_CHARS}`);
    await type("a".repeat(MAX_MESSAGE_CHARS + 200));
    expect(textarea().value).toHaveLength(MAX_MESSAGE_CHARS);
    expect(container.textContent).toContain(`${MAX_MESSAGE_CHARS}/${MAX_MESSAGE_CHARS}`);
    await press("Enter");
    await settle();
    expect(send.mock.calls[0]![0].message).toHaveLength(MAX_MESSAGE_CHARS);
  });

  it("shows the typing state while the reply loads, and keeps the conversation", async () => {
    let finish: (r: WidgetChatResponse) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    await render();
    await type("hi");
    await press("Enter");
    expect(bubbles("typing")).toHaveLength(1);
    await act(async () => finish({ conversationId: "conv-9", reply: "hello" }));
    expect(bubbles("typing")).toHaveLength(0);
    expect(bubbles("bot")).toEqual(["hello"]);
    await type("again");
    await press("Enter");
    await settle();
    expect(send.mock.calls[1]![0].conversationId).toBe("conv-9");
  });

  it("shows a friendly message when sending fails", async () => {
    send.mockRejectedValueOnce(new Error("boom"));
    await render();
    await type("hi");
    await press("Enter");
    await settle();
    expect(bubbles("bot")).toEqual([SEND_ERROR]);
  });

  it("uses a log with aria-live polite for messages", async () => {
    await render();
    const log = container.querySelector('[role="log"]')!;
    expect(log.getAttribute("aria-live")).toBe("polite");
  });
});

describe("loader messages", () => {
  it("open focuses the input", async () => {
    await render();
    expect(document.activeElement).not.toBe(textarea());
    await fromLoader({ ns, type: "open" });
    expect(document.activeElement).toBe(textarea());
  });

  it.each([
    ["the wrong origin", { origin: "https://evil.example" }],
    ["the wrong source", { source: {} }],
  ])("ignores open from %s", async (_name, from) => {
    await render();
    await fromLoader({ ns, type: "open" }, from);
    expect(document.activeElement).not.toBe(textarea());
  });

  it("posts unread while closed, and resets the count after open", async () => {
    await render();
    const unread = () => posted().filter((m) => m.type === "unread");
    await type("one");
    await press("Enter");
    await settle();
    await type("two");
    await press("Enter");
    await settle();
    expect(unread()).toEqual([
      { ns, type: "unread", count: 1 },
      { ns, type: "unread", count: 2 },
    ]);
    await fromLoader({ ns, type: "open" });
    await type("three");
    await press("Enter");
    await settle();
    expect(unread()).toHaveLength(2); // open: no unread
    await fromLoader({ ns, type: "closed" });
    await type("four");
    await press("Enter");
    await settle();
    expect(unread().at(-1)).toEqual({ ns, type: "unread", count: 1 });
  });

  it("asks for its content height, at least MIN_PANEL_HEIGHT, as it grows", async () => {
    // happy-dom has no layout: give the content wrapper a height that grows per message.
    const height = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName === "HEADER") return 60;
        if (this.tagName === "FORM") return 90;
        if (this.className === "space-y-3") return this.children.length * 150;
        return 0;
      });
    await render();
    const resizes = () =>
      posted()
        .filter((m) => m.type === "resize")
        .map((m) => m.height);
    expect(resizes()).toEqual([MIN_PANEL_HEIGHT]); // empty chat: the floor
    await type("hi");
    await press("Enter");
    await settle();
    // 2 bubbles: 60 + 300 + 32 + 90 = 482
    expect(resizes().at(-1)).toBe(482);
    for (const [, target] of parent.postMessage.mock.calls) expect(target).toBe(HOST);
    height.mockRestore();
  });

  it("Esc inside the panel posts close", async () => {
    await render();
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(parent.postMessage).toHaveBeenLastCalledWith({ ns, type: "close" }, HOST);
  });

  it("the close button posts close", async () => {
    await render();
    await act(async () => {
      container.querySelector<HTMLButtonElement>("header button")!.click();
    });
    expect(parent.postMessage).toHaveBeenLastCalledWith({ ns, type: "close" }, HOST);
    expect(container.querySelector("header button")!.textContent).toBe("Close chat");
  });
});
