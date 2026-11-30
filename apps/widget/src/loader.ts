// The widget loader: runs on the customer's site (project.md §6.5, §9).
// It adds one host element with a closed shadow root (the chat button) and,
// on the first click, the panel iframe inside that same shadow root.
// Nothing else on the host page is touched. Must stay under 5 kb minified.
import {
  WIDGET_CONFIG_PATH,
  WIDGET_EMBED_PARAMS,
  WIDGET_EMBED_PATH,
  WIDGET_MESSAGE_NAMESPACE,
  isPanelMessage,
  type LoaderMessage,
} from "@askwell/shared/widget-protocol";
// Type-only: erased from the bundle, so zod never ships to customer sites.
import type { WidgetAnimation, WidgetConfig, WidgetPosition } from "@askwell/shared";
import { css } from "./styles";

/** Copies of the shared lists (the shared ones live next to zod). A test keeps them equal. */
export const POSITIONS: readonly WidgetPosition[] = [
  "bottom-right",
  "bottom-left",
  "top-right",
  "top-left",
];
export const ANIMATIONS: readonly WidgetAnimation[] = ["fade", "slide", "scale"];

/** Panel height limits for `resize`, in CSS pixels. */
export const MIN_PANEL_HEIGHT = 200;
export const MAX_PANEL_HEIGHT = 600;

/** Set on `window` so a second copy of the script does nothing. */
const LOADED = Symbol.for("askwell.widget");

/** The config from `GET /api/widget/config`, or undefined if the shape is wrong. */
export function parseConfig(body: unknown): WidgetConfig | undefined {
  const config = (body as { config?: unknown } | null)?.config as
    Record<string, unknown> | null | undefined;
  if (typeof config !== "object" || config === null) return;
  const { buttonColor, position, label, animation, headerText, showBadge } = config;
  if (
    typeof buttonColor === "string" &&
    /^#[0-9a-f]{6}$/i.test(buttonColor) &&
    POSITIONS.includes(position as WidgetPosition) &&
    typeof label === "string" &&
    label.trim() !== "" &&
    ANIMATIONS.includes(animation as WidgetAnimation) &&
    typeof headerText === "string" &&
    typeof showBadge === "boolean"
  ) {
    return config as WidgetConfig;
  }
}

/** Black or white, whichever has more contrast on this `#rrggbb` background (WCAG). */
export function textColorOn(hex: string): "#000" | "#fff" {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const l =
    0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  // Contrast with black is (l + 0.05) / 0.05; with white, 1.05 / (l + 0.05).
  return (l + 0.05) * (l + 0.05) > 0.0525 ? "#000" : "#fff";
}

/** Finds the script tag, fetches the config and draws the button. Renders nothing on any error. */
export async function start(win: Window & typeof globalThis = window): Promise<void> {
  const flags = win as unknown as Record<symbol, boolean>;
  if (flags[LOADED]) return;
  flags[LOADED] = true;

  const doc = win.document;
  const script =
    (doc.currentScript as HTMLScriptElement | null) ??
    doc.querySelector<HTMLScriptElement>('script[data-key][src*="widget.js"]');
  try {
    const key = script?.dataset.key;
    if (!script || !key) throw 0;
    const appOrigin = new URL(script.src).origin;
    const query = new URLSearchParams({ [WIDGET_EMBED_PARAMS.key]: key });
    const res = await win.fetch(`${appOrigin}${WIDGET_CONFIG_PATH}?${query}`);
    const config = res.status === 200 ? parseConfig(await res.json()) : undefined;
    if (!config) throw 0;
    mount(win, appOrigin, key, config);
  } catch {
    win.console.warn("Chat widget not loaded: check the script's data-key.");
  }
}

function mount(
  win: Window & typeof globalThis,
  appOrigin: string,
  key: string,
  config: WidgetConfig,
): void {
  const doc = win.document;
  const host = doc.createElement("askwell-widget");
  // Inline, so host-page CSS can't style the host itself.
  host.style.cssText = "all:initial";
  const root = host.attachShadow({ mode: "closed" });

  const style = doc.createElement("style");
  style.textContent = css(config, textColorOn(config.buttonColor));
  const panel = doc.createElement("div");
  panel.className = "p";
  panel.id = "p";
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "b";
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", "p");
  // Static markup only; the label goes in as text, never HTML.
  button.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg><span class="l"></span><span class="u" hidden></span>';
  const [, labelEl, badge] = button.children as unknown as [Element, HTMLElement, HTMLElement];
  labelEl.textContent = config.label;
  // Panel last, so full screen on phones it covers the button.
  root.append(style, button, panel);

  let frame: HTMLIFrameElement | undefined;
  let open = false;
  let ready = false;

  const post = (type: LoaderMessage["type"]) => {
    // Only to the app's origin, never "*".
    if (ready) frame?.contentWindow?.postMessage({ ns: WIDGET_MESSAGE_NAMESPACE, type }, appOrigin);
  };

  const setUnread = (count: number) => {
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.hidden = count < 1;
  };

  const setOpen = (next: boolean) => {
    if (next === open) return;
    open = next;
    if (!frame) {
      frame = doc.createElement("iframe");
      frame.title = config.headerText;
      const query = new URLSearchParams({
        [WIDGET_EMBED_PARAMS.key]: key,
        [WIDGET_EMBED_PARAMS.origin]: win.location.origin,
      });
      frame.src = `${appOrigin}${WIDGET_EMBED_PATH}?${query}`;
      panel.append(frame);
    }
    panel.classList.toggle("o", next);
    button.setAttribute("aria-expanded", String(next));
    if (next) {
      setUnread(0);
      frame.focus();
      post("open");
    } else {
      post("closed");
      button.focus();
    }
  };

  button.addEventListener("click", () => setOpen(!open));
  doc.addEventListener("keydown", (event) => {
    if (open && event.key === "Escape") setOpen(false);
  });

  win.addEventListener("message", (event) => {
    if (
      event.origin !== appOrigin ||
      !frame ||
      event.source !== frame.contentWindow ||
      !isPanelMessage(event.data)
    ) {
      return;
    }
    const message = event.data;
    if (message.type === "ready") {
      ready = true;
      if (open) post("open");
    } else if (message.type === "close") {
      setOpen(false);
    } else if (message.type === "resize") {
      const height = Math.min(MAX_PANEL_HEIGHT, Math.max(MIN_PANEL_HEIGHT, message.height));
      panel.style.setProperty("--h", `${Math.round(height)}px`);
    } else if (!open) {
      setUnread(message.count);
    }
  });

  (doc.body ?? doc.documentElement).append(host);
}
