// The postMessage contract between the widget loader (apps/widget, on the
// customer's site) and the chat panel (apps/web/app/embed, in the iframe).
// project.md §6.5 and §9.
//
// The loader loads this file through `@askwell/shared/widget-protocol` and
// must stay under 5 kb, so this file depends on nothing: no zod, nothing else
// from shared. Keep the guards small and hand-written.
//
// Both sides still check `event.origin` on every message, and never post with
// `*` as the target origin. These guards check only the message's shape.

/** Every message carries this, so other scripts' messages are ignored. Bump on breaking changes. */
export const WIDGET_MESSAGE_NAMESPACE = "askwell:v1";

/** The panel page the loader opens in its iframe. */
export const WIDGET_EMBED_PATH = "/embed";

/** Query params on the embed URL. */
export const WIDGET_EMBED_PARAMS = {
  /** The project's public key (`pk_...`). */
  key: "key",
  /** The host page's origin: the only origin the panel may post to. */
  origin: "origin",
} as const;

/** Public widget config route (`GET ?key=pk_...`). */
export const WIDGET_CONFIG_PATH = "/api/widget/config";

/** localStorage key for the visitor ID, in the iframe's storage. */
export const WIDGET_VISITOR_ID_STORAGE_KEY = "askwell:visitor-id";

type Message<T extends string, Data = unknown> = {
  ns: typeof WIDGET_MESSAGE_NAMESPACE;
  type: T;
} & Data;

// Panel → loader
/** The panel has loaded and is listening. */
export type PanelReadyMessage = Message<"ready">;
/** The visitor closed the panel. */
export type PanelCloseMessage = Message<"close">;
/** The panel's content height in CSS pixels, so the loader can size the iframe. */
export type PanelResizeMessage = Message<"resize", { height: number }>;
/** Bot replies the visitor hasn't seen while the panel was closed. */
export type PanelUnreadMessage = Message<"unread", { count: number }>;

export type PanelMessage =
  PanelReadyMessage | PanelCloseMessage | PanelResizeMessage | PanelUnreadMessage;

// Loader → panel
/** The panel became visible: focus the input and clear unread. */
export type LoaderOpenMessage = Message<"open">;
/** The panel was hidden. */
export type LoaderClosedMessage = Message<"closed">;

export type LoaderMessage = LoaderOpenMessage | LoaderClosedMessage;

type Fields = Record<string, unknown>;

/** The message's fields if it is a plain object in our namespace. */
function fields(data: unknown): Fields | undefined {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return undefined;
  const record = data as Fields;
  return record.ns === WIDGET_MESSAGE_NAMESPACE ? record : undefined;
}

/** A finite number ≥ 0; with `integer`, also a whole number. */
function isCount(value: unknown, integer: boolean): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!integer || Number.isInteger(value))
  );
}

/** True for a well-formed panel → loader message. */
export function isPanelMessage(data: unknown): data is PanelMessage {
  const message = fields(data);
  switch (message?.type) {
    case "ready":
    case "close":
      return true;
    case "resize":
      return isCount(message.height, false);
    case "unread":
      return isCount(message.count, true);
    default:
      return false;
  }
}

/** True for a well-formed loader → panel message. */
export function isLoaderMessage(data: unknown): data is LoaderMessage {
  const type = fields(data)?.type;
  return type === "open" || type === "closed";
}
