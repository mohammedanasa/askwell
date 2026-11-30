import { describe, expect, it } from "vitest";
import {
  WIDGET_CONFIG_PATH,
  WIDGET_EMBED_PARAMS,
  WIDGET_EMBED_PATH,
  WIDGET_MESSAGE_NAMESPACE,
  WIDGET_VISITOR_ID_STORAGE_KEY,
  isLoaderMessage,
  isPanelMessage,
  type LoaderMessage,
  type PanelMessage,
} from "./widget-protocol";
import * as fromIndex from "./index";

const ns = WIDGET_MESSAGE_NAMESPACE;

const panelMessages: PanelMessage[] = [
  { ns, type: "ready" },
  { ns, type: "close" },
  { ns, type: "resize", height: 0 },
  { ns, type: "resize", height: 480.5 },
  { ns, type: "unread", count: 0 },
  { ns, type: "unread", count: 3 },
];

const loaderMessages: LoaderMessage[] = [
  { ns, type: "open" },
  { ns, type: "closed" },
];

const notObjects = [undefined, null, "ready", 42, true, [ns, "ready"], () => {}];

describe("constants", () => {
  it("match the contract", () => {
    expect(WIDGET_MESSAGE_NAMESPACE).toBe("askwell:v1");
    expect(WIDGET_EMBED_PATH).toBe("/embed");
    expect(WIDGET_EMBED_PARAMS).toEqual({ key: "key", origin: "origin" });
    expect(WIDGET_CONFIG_PATH).toBe("/api/widget/config");
    expect(WIDGET_VISITOR_ID_STORAGE_KEY).toBe("askwell:visitor-id");
  });

  it("are re-exported from the package index", () => {
    expect(fromIndex.WIDGET_MESSAGE_NAMESPACE).toBe(WIDGET_MESSAGE_NAMESPACE);
    expect(fromIndex.isPanelMessage).toBe(isPanelMessage);
    expect(fromIndex.isLoaderMessage).toBe(isLoaderMessage);
  });
});

describe("isPanelMessage", () => {
  it.each(panelMessages)("accepts %j", (message) => {
    expect(isPanelMessage(message)).toBe(true);
  });

  it.each(loaderMessages)("rejects the loader message %j", (message) => {
    expect(isPanelMessage(message)).toBe(false);
  });

  it.each(["askwell:v2", "askwell", "", undefined, 1])("rejects namespace %j", (wrong) => {
    expect(isPanelMessage({ ns: wrong, type: "ready" })).toBe(false);
  });

  it.each(["", "READY", "resized", "toString", undefined, 1])("rejects type %j", (type) => {
    expect(isPanelMessage({ ns, type })).toBe(false);
  });

  it.each([undefined, null, -1, -0.5, Number.NaN, Number.POSITIVE_INFINITY, "480"])(
    "rejects resize with height %j",
    (height) => {
      expect(isPanelMessage({ ns, type: "resize", height })).toBe(false);
    },
  );

  it("rejects resize with no height field", () => {
    expect(isPanelMessage({ ns, type: "resize" })).toBe(false);
  });

  it.each([undefined, -1, 1.5, Number.NaN, "2"])("rejects unread with count %j", (count) => {
    expect(isPanelMessage({ ns, type: "unread", count })).toBe(false);
  });

  it.each(notObjects)("rejects the non-object %j", (data) => {
    expect(isPanelMessage(data)).toBe(false);
  });
});

describe("isLoaderMessage", () => {
  it.each(loaderMessages)("accepts %j", (message) => {
    expect(isLoaderMessage(message)).toBe(true);
  });

  it.each(panelMessages)("rejects the panel message %j", (message) => {
    expect(isLoaderMessage(message)).toBe(false);
  });

  it("rejects a wrong namespace", () => {
    expect(isLoaderMessage({ ns: "askwell:v2", type: "open" })).toBe(false);
  });

  it.each(["", "OPEN", "close", undefined])("rejects type %j", (type) => {
    expect(isLoaderMessage({ ns, type })).toBe(false);
  });

  it.each(notObjects)("rejects the non-object %j", (data) => {
    expect(isLoaderMessage(data)).toBe(false);
  });
});
