import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { APP_NAME } from "@askwell/shared";

type AuthState = "loading" | "failed" | "signed-out" | "signed-in";
const clerk = vi.hoisted(() => ({ state: "signed-out" as AuthState }));

vi.mock("@clerk/nextjs", () => ({
  ClerkLoading: ({ children }: { children: ReactNode }) =>
    clerk.state === "loading" ? children : null,
  ClerkFailed: ({ children }: { children: ReactNode }) =>
    clerk.state === "failed" ? children : null,
  Show: ({ when, children }: { when: string; children: ReactNode }) =>
    clerk.state === when ? children : null,
}));

const { Header, HeaderView, MENU_ID, NAV_LINKS, nextMenuOpen } = await import("./Header");

const render = (open = false) => renderToStaticMarkup(<HeaderView open={open} onMenu={() => {}} />);

/** The visible text of the CTA buttons and links, outside the nav lists. */
function ctas(html: string): string[] {
  const actions = html.split("</nav>")[1]?.split('id="' + MENU_ID)[0] ?? "";
  return [...actions.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(
    (match) => `${match[2]} ${match[1]}`,
  );
}

/** Every element in a rendered tree, without running child components. */
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  return [node as ReactElement<Record<string, unknown>>, ...elements(node.props.children)];
}

beforeEach(() => {
  clerk.state = "signed-out";
});

describe("landing header", () => {
  it("renders the logo mark and APP_NAME, linking home", () => {
    const html = render();
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*><span[^>]*><svg[^>]*aria-hidden="true"/);
    expect(html).toContain(`<span>${APP_NAME}</span>`);
  });

  it("renders the four section links in the desktop nav and the menu", () => {
    const html = render();
    for (const link of NAV_LINKS) {
      expect(html.split(`href="${link.href}"`)).toHaveLength(3);
      expect(html).toContain(`>${link.label}</a>`);
    }
    expect(NAV_LINKS.map((link) => link.label)).toEqual([
      "How it works",
      "Demo",
      "Pricing",
      "Install",
    ]);
  });

  it("shows Sign in and Start free when signed out", () => {
    expect(ctas(render())).toEqual(["Sign in /sign-in", "Start free /sign-up"]);
    expect(render(true)).toMatch(/id="landing-menu"[\s\S]*href="\/sign-in"[^>]*>Sign in</);
  });

  it.each(["loading", "failed"] as const)(
    "shows the signed-out buttons while Clerk is %s",
    (state) => {
      clerk.state = state;
      expect(ctas(render())).toEqual(["Sign in /sign-in", "Start free /sign-up"]);
    },
  );

  it("shows only Dashboard when signed in", () => {
    clerk.state = "signed-in";
    const html = render(true);
    expect(ctas(html)).toEqual(["Dashboard /dashboard"]);
    expect(html).not.toContain("/sign-in");
    expect(html).not.toContain("/sign-up");
  });

  it("keeps Start free outside the folding menu", () => {
    const html = render();
    const menu = html.slice(html.indexOf(`id="${MENU_ID}"`));
    expect(menu).not.toContain("Start free");
    expect(html).toContain("Start free");
  });

  it("renders a closed disclosure that controls the menu", () => {
    const html = render();
    expect(html).toMatch(
      new RegExp(`<button[^>]*aria-expanded="false"[^>]*aria-controls="${MENU_ID}"`),
    );
    expect(html).toMatch(new RegExp(`<nav id="${MENU_ID}"[^>]*hidden=""`));
    expect(html).toContain('<span class="sr-only">Menu</span>');
  });

  it("renders an open menu with aria-expanded true and no hidden attribute", () => {
    const html = render(true);
    expect(html).toContain('aria-expanded="true"');
    expect(html).not.toMatch(new RegExp(`<nav id="${MENU_ID}"[^>]*hidden=""`));
  });

  it("gives the desktop and mobile navs different landmark names", () => {
    const labels = [...render().matchAll(/<nav[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["Main", "Main menu"]);
  });

  it("starts closed", () => {
    expect(renderToStaticMarkup(<Header />)).toContain('aria-expanded="false"');
  });
});

describe("mobile menu", () => {
  it("the button opens and closes it", () => {
    expect(nextMenuOpen(false, "toggle")).toBe(true);
    expect(nextMenuOpen(true, "toggle")).toBe(false);
  });

  it("Esc and choosing a link close it, and never open it", () => {
    for (const event of ["escape", "link"] as const) {
      expect(nextMenuOpen(true, event)).toBe(false);
      expect(nextMenuOpen(false, event)).toBe(false);
    }
  });

  it("wires the button to toggle and each menu link to close", () => {
    const onMenu = vi.fn();
    const tree = elements(HeaderView({ open: true, onMenu }));
    const button = tree.find((el) => el.type === "button");
    (button?.props.onClick as () => void)();
    expect(onMenu).toHaveBeenLastCalledWith("toggle");

    const menu = tree.find((el) => el.props.id === MENU_ID);
    const links = elements(menu?.props.children as ReactNode).filter(
      (el) => typeof el.props.onClick === "function",
    );
    // The four section links plus Sign in.
    expect(links).toHaveLength(NAV_LINKS.length + 1);
    onMenu.mockClear();
    for (const link of links) (link.props.onClick as () => void)();
    expect(onMenu.mock.calls).toEqual(links.map(() => ["link"]));
  });
});
