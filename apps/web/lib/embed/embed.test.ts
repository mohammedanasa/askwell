import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_WIDGET_CONFIG } from "@askwell/shared";
import {
  WIDGET_MESSAGE_NAMESPACE as ns,
  WIDGET_VISITOR_ID_STORAGE_KEY,
} from "@askwell/shared/widget-protocol";
import { fetchWidgetConfig } from "./config";
import { createMessenger, parseHostOrigin } from "./messenger";
import { MOCK_REPLY, MOCK_REPLY_DELAY_MS, mockReply } from "./mock-reply";
import { sendMessage } from "./send-message";
import { getVisitorId, resetMemoryVisitorId } from "./visitor-id";

const HOST = "https://shop.example";

describe("parseHostOrigin", () => {
  it.each([HOST, "http://localhost:8080", "https://sub.shop.example:8443"])("accepts %s", (raw) => {
    expect(parseHostOrigin(raw)).toBe(raw);
  });

  it.each([
    null,
    undefined,
    "",
    "*",
    "null",
    "shop.example",
    "https://shop.example/",
    "https://shop.example/path",
    "https://shop.example?x=1",
    "HTTPS://SHOP.EXAMPLE",
    "javascript:alert(1)",
    "data:text/html,hi",
    "file:///etc/passwd",
    "ftp://shop.example",
  ])("rejects %j", (raw) => {
    expect(parseHostOrigin(raw)).toBeNull();
  });
});

/** A stand-in for the iframe's window, with its own parent. */
function fakeWindow() {
  const handlers = new Set<(event: MessageEvent) => void>();
  const parent = { postMessage: vi.fn() };
  const win = {
    parent,
    addEventListener: (_type: string, fn: (event: MessageEvent) => void) => handlers.add(fn),
    removeEventListener: (_type: string, fn: (event: MessageEvent) => void) => handlers.delete(fn),
  };
  const deliver = (event: { source: unknown; origin: string; data: unknown }) =>
    handlers.forEach((fn) => fn(event as unknown as MessageEvent));
  return { win: win as unknown as Window, parent, deliver, handlers };
}

describe("createMessenger", () => {
  it("posts with the namespace, only to the host origin", () => {
    const { win, parent } = fakeWindow();
    const messenger = createMessenger(win, HOST);
    messenger.post({ type: "ready" });
    messenger.post({ type: "resize", height: 420 });
    messenger.post({ type: "unread", count: 2 });
    expect(parent.postMessage.mock.calls).toEqual([
      [{ ns, type: "ready" }, HOST],
      [{ ns, type: "resize", height: 420 }, HOST],
      [{ ns, type: "unread", count: 2 }, HOST],
    ]);
    for (const call of parent.postMessage.mock.calls) expect(call[1]).not.toBe("*");
  });

  it("posts nothing when not framed", () => {
    const top = { postMessage: vi.fn(), addEventListener() {}, removeEventListener() {} };
    (top as unknown as { parent: unknown }).parent = top;
    createMessenger(top as unknown as Window, HOST).post({ type: "ready" });
    expect(top.postMessage).not.toHaveBeenCalled();
  });

  it("accepts only checked messages from the parent at the host origin", () => {
    const { win, parent, deliver, handlers } = fakeWindow();
    const handler = vi.fn();
    const stop = createMessenger(win, HOST).listen(handler);

    deliver({ source: parent, origin: HOST, data: { ns, type: "open" } });
    deliver({ source: parent, origin: "https://evil.example", data: { ns, type: "open" } });
    deliver({ source: {}, origin: HOST, data: { ns, type: "open" } });
    deliver({ source: win, origin: HOST, data: { ns, type: "open" } });
    deliver({ source: parent, origin: HOST, data: { ns: "other", type: "open" } });
    deliver({ source: parent, origin: HOST, data: { ns, type: "close" } }); // a panel message
    deliver({ source: parent, origin: HOST, data: "open" });
    deliver({ source: parent, origin: HOST, data: { ns, type: "closed" } });

    expect(handler.mock.calls).toEqual([[{ ns, type: "open" }], [{ ns, type: "closed" }]]);
    stop();
    expect(handlers.size).toBe(0);
  });
});

describe("getVisitorId", () => {
  beforeEach(() => resetMemoryVisitorId());

  function memoryStorage() {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      data,
    } as unknown as Storage & { data: Map<string, string> };
  }

  it("creates an ID once and reuses it across visits", () => {
    const storage = memoryStorage();
    const newId = vi.fn().mockReturnValueOnce("id-1").mockReturnValueOnce("id-2");
    expect(getVisitorId(() => storage, newId)).toBe("id-1");
    expect(getVisitorId(() => storage, newId)).toBe("id-1");
    expect(storage.data.get(WIDGET_VISITOR_ID_STORAGE_KEY)).toBe("id-1");
    expect(newId).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "localStorage access throws",
      () => {
        throw new DOMException("denied", "SecurityError");
      },
    ],
    [
      "getItem throws",
      () =>
        ({
          getItem() {
            throw new Error("blocked");
          },
        }) as unknown as Storage,
    ],
    [
      "setItem throws",
      () =>
        ({
          getItem: () => null,
          setItem() {
            throw new DOMException("full", "QuotaExceededError");
          },
        }) as unknown as Storage,
    ],
  ])("falls back to one in-memory ID when %s", (_name, storage) => {
    const newId = vi.fn().mockReturnValueOnce("mem-1").mockReturnValueOnce("mem-2");
    expect(getVisitorId(storage, newId)).toBe("mem-1");
    expect(getVisitorId(storage, newId)).toBe("mem-1");
  });

  it("uses a random UUID by default", () => {
    const storage = memoryStorage();
    expect(getVisitorId(() => storage)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("mock reply and sendMessage", () => {
  afterEach(() => vi.useRealTimers());

  it("answers after about 800 ms", async () => {
    vi.useFakeTimers();
    let reply: string | undefined;
    void mockReply("hi").then((r) => (reply = r));
    await vi.advanceTimersByTimeAsync(MOCK_REPLY_DELAY_MS - 1);
    expect(reply).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(reply).toBe(MOCK_REPLY);
  });

  it("returns the chat route's response shape and keeps the conversation", async () => {
    vi.useFakeTimers();
    const first = sendMessage({ key: "pk_x", visitorId: "v", message: "hi" });
    await vi.advanceTimersByTimeAsync(MOCK_REPLY_DELAY_MS);
    const { conversationId, reply } = await first;
    expect(reply).toBe(MOCK_REPLY);
    expect(conversationId).toMatch(/^[0-9a-f-]{36}$/);

    const second = sendMessage({ key: "pk_x", visitorId: "v", conversationId, message: "again" });
    await vi.advanceTimersByTimeAsync(MOCK_REPLY_DELAY_MS);
    expect((await second).conversationId).toBe(conversationId);
  });
});

describe("fetchWidgetConfig", () => {
  const ok = (body: unknown, status = 200) =>
    vi.fn<typeof fetch>(async () => Response.json(body, { status }));

  it("fetches the same-origin config route with the key", async () => {
    const fetchImpl = ok({ config: DEFAULT_WIDGET_CONFIG });
    expect(await fetchWidgetConfig("pk_a b", fetchImpl)).toEqual(DEFAULT_WIDGET_CONFIG);
    expect(fetchImpl).toHaveBeenCalledWith("/api/widget/config?key=pk_a+b", { cache: "no-store" });
  });

  it.each([
    ["a 404", ok({ error: { code: "not_found", message: "x" } }, 404)],
    ["a 400", ok({ error: { code: "validation_error", message: "x" } }, 400)],
    ["a bad shape", ok({ config: { ...DEFAULT_WIDGET_CONFIG, position: "middle" } })],
    [
      "a network error",
      vi.fn<typeof fetch>(async () => {
        throw new TypeError("offline");
      }),
    ],
  ])("returns null on %s", async (_name, fetchImpl) => {
    expect(await fetchWidgetConfig("pk_x", fetchImpl)).toBeNull();
  });
});
