"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { APP_NAME, MAX_MESSAGE_CHARS, type WidgetConfig } from "@askwell/shared";
import { WIDGET_EMBED_PARAMS } from "@askwell/shared/widget-protocol";
import { fetchWidgetConfig } from "../../lib/embed/config";
import { createMessenger, parseHostOrigin, type Messenger } from "../../lib/embed/messenger";
import { sendMessage } from "../../lib/embed/send-message";
import { getVisitorId } from "../../lib/embed/visitor-id";
import { cx } from "../cx";

/** Show the character counter from this many characters. */
export const COUNTER_FROM = MAX_MESSAGE_CHARS - 100;

/** The panel never asks to be shorter than this, so an empty chat isn't a thin strip. */
export const MIN_PANEL_HEIGHT = 400;

export const SEND_ERROR = "Sorry, something went wrong. Please try again.";

export interface EmbedDeps {
  win: Window;
  fetchConfig: (key: string) => Promise<WidgetConfig | null>;
  send: typeof sendMessage;
  visitorId: () => string;
}

const defaultDeps = (): EmbedDeps => ({
  win: window,
  fetchConfig: (key) => fetchWidgetConfig(key),
  send: sendMessage,
  visitorId: () => getVisitorId(),
});

interface ChatMessage {
  id: number;
  role: "visitor" | "bot";
  text: string;
}

type Status =
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "ready"; key: string; config: WidgetConfig; messenger: Messenger };

/**
 * The chat panel inside the widget's iframe (project.md §6.5). Reads `key`
 * and `origin` from its URL, loads the config, and talks to the loader only
 * through the checked messenger. Every message renders as text.
 */
export function EmbedPanel({ deps: overrides }: { deps?: Partial<EmbedDeps> }) {
  // Resolved in the first effect: `window` doesn't exist during server render.
  const [overridesAtMount] = useState(overrides);
  const depsRef = useRef<EmbedDeps | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);

  const openRef = useRef(false);
  const unreadRef = useRef(0);
  const nextId = useRef(1);
  const conversationId = useRef<string | undefined>(undefined);
  const headerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastHeight = useRef(0);

  const messenger = status.kind === "ready" ? status.messenger : null;

  // Load: params → config → ready. Any problem shows "Chat unavailable" and posts nothing.
  useEffect(() => {
    const deps = { ...defaultDeps(), ...overridesAtMount };
    depsRef.current = deps;
    let cancelled = false;
    const params = new URLSearchParams(deps.win.location.search);
    const key = params.get(WIDGET_EMBED_PARAMS.key);
    const origin = parseHostOrigin(params.get(WIDGET_EMBED_PARAMS.origin));
    const load = key && origin ? deps.fetchConfig(key) : Promise.resolve(null);
    void load.then((config) => {
      if (cancelled) return;
      setStatus(
        config && key && origin
          ? { kind: "ready", key, config, messenger: createMessenger(deps.win, origin) }
          : { kind: "unavailable" },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [overridesAtMount]);

  // Once ready: say so, follow open/closed, and close on Esc (keys inside
  // this iframe never reach the host page's own Esc handler).
  useEffect(() => {
    const deps = depsRef.current;
    if (!messenger || !deps) return;
    const stop = messenger.listen((message) => {
      if (message.type === "open") {
        openRef.current = true;
        unreadRef.current = 0;
        inputRef.current?.focus();
      } else {
        openRef.current = false;
      }
    });
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") messenger.post({ type: "close" });
    };
    deps.win.document.addEventListener("keydown", onKeyDown);
    messenger.post({ type: "ready" });
    return () => {
      stop();
      deps.win.document.removeEventListener("keydown", onKeyDown);
    };
  }, [messenger]);

  // Keep the newest message in view, and tell the loader how tall the chat wants to be.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    // The chat's natural height: the content inside the scroll area, not the
    // area itself (which always fills the iframe, so it could never shrink).
    const listPadding = list.offsetHeight - list.clientHeight + 32; // borders + py-4
    const natural =
      (headerRef.current?.offsetHeight ?? 0) +
      (contentRef.current?.offsetHeight ?? 0) +
      listPadding +
      (footerRef.current?.offsetHeight ?? 0);
    const height = Math.max(MIN_PANEL_HEIGHT, natural);
    if (messenger && natural > 0 && height !== lastHeight.current) {
      lastHeight.current = height;
      messenger.post({ type: "resize", height });
    }
  }, [messages, typing, messenger]);

  const addMessage = (role: ChatMessage["role"], text: string) => {
    const id = nextId.current++;
    setMessages((current) => [...current, { id, role, text }]);
  };

  const submit = useCallback(async () => {
    const deps = depsRef.current;
    if (status.kind !== "ready" || typing || !deps) return;
    const message = draft.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!message) return;
    setDraft("");
    addMessage("visitor", message);
    setTyping(true);
    try {
      const response = await deps.send({
        key: status.key,
        visitorId: deps.visitorId(),
        conversationId: conversationId.current,
        message,
      });
      conversationId.current = response.conversationId;
      addMessage("bot", response.reply);
    } catch {
      addMessage("bot", SEND_ERROR);
    } finally {
      setTyping(false);
    }
    if (!openRef.current) {
      unreadRef.current += 1;
      status.messenger.post({ type: "unread", count: unreadRef.current });
    }
  }, [status, typing, draft]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends; Shift+Enter (or Enter while composing, e.g. IME) adds a line.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  if (status.kind !== "ready") {
    return (
      <div className="flex h-dvh items-center justify-center bg-bg text-sm text-muted">
        {status.kind === "unavailable" ? <p>Chat unavailable</p> : <p aria-busy="true">Loading…</p>}
      </div>
    );
  }

  const { config } = status;
  const nearLimit = draft.length >= COUNTER_FROM;

  return (
    <div className="flex h-dvh flex-col bg-glass text-fg backdrop-blur-glass">
      <header
        ref={headerRef}
        className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3"
      >
        <h1 className="min-w-0 truncate text-base font-semibold">{config.headerText}</h1>
        <button
          type="button"
          onClick={() => messenger?.post({ type: "close" })}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control hover:bg-glow"
        >
          <span className="sr-only">Close chat</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="size-5"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Messages"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm"
      >
        <div ref={contentRef} className="space-y-3">
          {messages.length === 0 && (
            <p className="text-center text-muted">Ask a question to get started.</p>
          )}
          {messages.map((message) => (
            // Plain text children: React escapes them, so nothing is parsed as HTML.
            <p
              key={message.id}
              data-role={message.role}
              className={cx(
                "w-fit max-w-[85%] rounded-panel px-4 py-2.5 break-words whitespace-pre-wrap",
                message.role === "visitor"
                  ? "ml-auto bg-primary text-primary-fg"
                  : "mr-auto border border-line bg-surface",
              )}
            >
              {message.text}
            </p>
          ))}
          {typing && (
            <p
              data-role="typing"
              className="mr-auto w-fit rounded-panel border border-line bg-surface px-4 py-2.5 text-muted"
            >
              <span aria-hidden="true">…</span>
              <span className="sr-only">Typing</span>
            </p>
          )}
        </div>
      </div>

      <form ref={footerRef} onSubmit={onSubmit} className="shrink-0 border-t border-line p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, MAX_MESSAGE_CHARS))}
            onKeyDown={onKeyDown}
            maxLength={MAX_MESSAGE_CHARS}
            rows={1}
            aria-label="Message"
            aria-describedby={nearLimit ? "embed-counter" : undefined}
            placeholder="Type a message…"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-control border border-line bg-surface px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={typing || draft.trim() === ""}
            className="min-h-11 rounded-control bg-primary px-4 text-sm font-medium text-primary-fg disabled:opacity-50"
          >
            Send
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
          {config.showBadge ? (
            <a href="/" target="_blank" rel="noopener noreferrer" className="hover:text-fg">
              Powered by {APP_NAME}
            </a>
          ) : (
            <span />
          )}
          {nearLimit && (
            <span id="embed-counter">
              {draft.length}/{MAX_MESSAGE_CHARS}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
