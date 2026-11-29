/**
 * Which paths need a signed-in owner (project.md §6.2, §8).
 *
 * A pure function so it can be tested without Clerk. `proxy.ts` uses it for
 * the early 401 / sign-in redirect; each page and route handler still checks
 * auth itself, because middleware matches on URL paths only.
 *
 * Clerk's `createRouteMatcher` is deprecated in @clerk/nextjs 7, so this is
 * our own matcher.
 */

export type RouteAccess = "owner-page" | "owner-api" | "public";

/** Signed-out visitors are redirected to /sign-in. */
export const OWNER_PAGE_PREFIXES = ["/dashboard"] as const;

/** Signed-out callers get a 401 JSON error, never a redirect. */
export const OWNER_API_PREFIXES = [
  "/api/projects",
  "/api/knowledge",
  "/api/conversations",
] as const;

export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";
export const AFTER_AUTH_PATH = "/dashboard";

/** True when `pathname` is `prefix` itself or a path below it. */
function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Strips query/hash, then lower-cases and percent-decodes the path, so `/%64ashboard` or
 * `/API/projects` can't slip past as public.
 */
function normalize(pathname: string): string {
  // Callers pass a pathname, but drop any query or hash so `/embed?key=…` still matches.
  let path = pathname.split(/[?#]/, 1)[0] ?? "";
  try {
    path = decodeURIComponent(path);
  } catch {
    // Malformed escapes: match on the raw path.
  }
  return path.toLowerCase();
}

/** Everything not listed as owner-only is public (landing, sign-in, embed, widget API, webhooks). */
export function routeAccess(pathname: string): RouteAccess {
  const path = normalize(pathname);
  if (OWNER_API_PREFIXES.some((prefix) => isUnder(path, prefix))) return "owner-api";
  if (OWNER_PAGE_PREFIXES.some((prefix) => isUnder(path, prefix))) return "owner-page";
  return "public";
}
