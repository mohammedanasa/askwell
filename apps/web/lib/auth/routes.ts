// Which paths need a Clerk session (project.md §6.2, §8).
// Used by `proxy.ts` for the early redirect / 401. Every owner page and
// route handler still checks the session itself; this is not the only gate.

export type RouteKind = "owner-page" | "owner-api" | "public";

/** Path prefixes; each matches the path itself and anything below it. */
const OWNER_PAGES = ["/dashboard"];
const OWNER_API = ["/api/projects", "/api/knowledge", "/api/conversations"];

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Normalizes case and trailing slashes so `/Dashboard/` can't slip past. */
function normalize(pathname: string): string {
  const lower = pathname.toLowerCase();
  const trimmed = lower.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export function classifyRoute(pathname: string): RouteKind {
  const path = normalize(pathname);
  if (OWNER_API.some((prefix) => under(path, prefix))) return "owner-api";
  if (OWNER_PAGES.some((prefix) => under(path, prefix))) return "owner-page";
  return "public";
}

export const SIGN_IN_URL = "/sign-in";
export const SIGN_UP_URL = "/sign-up";
export const AFTER_AUTH_URL = "/dashboard";
