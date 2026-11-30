// The panel's side of the widget postMessage contract (project.md §6.5, §9).
import {
  WIDGET_MESSAGE_NAMESPACE,
  isLoaderMessage,
  type LoaderMessage,
  type PanelMessage,
} from "@askwell/shared/widget-protocol";

/**
 * The host page's origin from the embed URL, if it is a bare http(s) origin
 * (`https://shop.example`, no path). Anything else is null, and the panel then
 * never posts: it must never fall back to `*`.
 */
export function parseHostOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin === raw ? raw : null;
  } catch {
    return null;
  }
}

/** A panel message without `ns`, e.g. `{ type: "resize", height: 420 }`. */
type Outgoing = PanelMessage extends infer M
  ? M extends PanelMessage
    ? Omit<M, "ns">
    : never
  : never;

export interface Messenger {
  /** Posts to the host page, only to its origin. */
  post(message: Outgoing): void;
  /** Calls `handler` for checked loader messages. Returns an unsubscribe function. */
  listen(handler: (message: LoaderMessage) => void): () => void;
}

/**
 * Talks to the loader in the parent window. Posts go only to `hostOrigin`
 * (never `*`). Incoming messages count only if they come from the parent
 * window, from `hostOrigin`, and pass `isLoaderMessage`.
 */
export function createMessenger(win: Window, hostOrigin: string): Messenger {
  return {
    post(message) {
      // Opened directly (not in an iframe): there's no loader to talk to.
      if (win.parent === win) return;
      win.parent.postMessage({ ns: WIDGET_MESSAGE_NAMESPACE, ...message }, hostOrigin);
    },
    listen(handler) {
      const onMessage = (event: MessageEvent) => {
        if (event.source !== win.parent || event.origin !== hostOrigin) return;
        if (isLoaderMessage(event.data)) handler(event.data);
      };
      win.addEventListener("message", onMessage);
      return () => win.removeEventListener("message", onMessage);
    },
  };
}
