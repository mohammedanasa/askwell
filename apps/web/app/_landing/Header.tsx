"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ClerkFailed, ClerkLoading, Show } from "@clerk/nextjs";
import { Button } from "../../components/Button";
import { Container } from "../../components/Container";
import { Logo } from "../../components/Logo";

/** Each `href` is `#` + a section `id` on the landing page. */
export const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#demo", label: "Demo" },
  { href: "#pricing", label: "Pricing" },
  { href: "#install", label: "Install" },
] as const;

export const MENU_ID = "landing-menu";

export type MenuEvent = "toggle" | "escape" | "link";

/** The menu's open state after an event. Only the button opens it. */
export function nextMenuOpen(open: boolean, event: MenuEvent): boolean {
  return event === "toggle" ? !open : false;
}

const navLink = "text-sm text-muted hover:text-fg motion-safe:transition";

/**
 * Shown when signed out, and also while Clerk loads (so the static HTML has the
 * signed-out buttons) or if it fails to load. Read on the client: `/` stays static.
 */
function SignedOutOnly({ children }: { children: ReactNode }) {
  return (
    <>
      <ClerkLoading>{children}</ClerkLoading>
      <ClerkFailed>{children}</ClerkFailed>
      <Show when="signed-out">{children}</Show>
    </>
  );
}

interface HeaderViewProps {
  open: boolean;
  onMenu: (event: MenuEvent) => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}

/** The header markup. State lives in `Header`. */
export function HeaderView({ open, onMenu, buttonRef }: HeaderViewProps): ReactNode {
  return (
    <header className="sticky top-0 z-20 border-b border-glass-line bg-glass backdrop-blur-glass">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link href="/" className="rounded-control text-base">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className={navLink}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <SignedOutOnly>
            <Link href="/sign-in" className={`${navLink} hidden md:inline`}>
              Sign in
            </Link>
            <Button href="/sign-up">Start free</Button>
          </SignedOutOnly>
          <Show when="signed-in">
            <Button href="/dashboard">Dashboard</Button>
          </Show>
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={MENU_ID}
            onClick={() => onMenu("toggle")}
            className="inline-flex size-11 items-center justify-center rounded-control text-fg hover:bg-glow md:hidden"
          >
            <span className="sr-only">Menu</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="size-5"
            >
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </Container>

      <nav
        id={MENU_ID}
        aria-label="Main menu"
        hidden={!open}
        className="border-t border-glass-line md:hidden"
      >
        <Container>
          <ul className="flex flex-col py-2">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => onMenu("link")}
                  className="flex min-h-11 items-center text-base text-fg"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <SignedOutOnly>
              <li>
                <Link
                  href="/sign-in"
                  onClick={() => onMenu("link")}
                  className="flex min-h-11 items-center text-base text-fg"
                >
                  Sign in
                </Link>
              </li>
            </SignedOutOnly>
          </ul>
        </Container>
      </nav>
    </header>
  );
}

/** Sticky landing header. Below `md` the links fold into a disclosure menu. */
export function Header() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen((current) => nextMenuOpen(current, "escape"));
      // Esc leaves focus on the button that opened the menu.
      buttonRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <HeaderView
      open={open}
      buttonRef={buttonRef}
      onMenu={(event) => setOpen((current) => nextMenuOpen(current, event))}
    />
  );
}
