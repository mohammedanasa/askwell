import { clerkMiddleware } from "@clerk/nextjs/server";
import { routeAccess, SIGN_IN_PATH, SIGN_UP_PATH } from "./lib/auth/routes";
import { unauthorizedResponse } from "./lib/auth/unauthorized";

/**
 * Lets Clerk read the session on every request, and turns signed-out
 * requests to owner routes away early. This is not the only check: every
 * dashboard page calls `auth.protect()` and every owner route handler checks
 * `auth()` itself.
 */
export default clerkMiddleware(
  async (auth, req) => {
    const access = routeAccess(req.nextUrl.pathname);
    if (access === "public") return;

    const { isAuthenticated, redirectToSignIn } = await auth();
    if (isAuthenticated) return;

    if (access === "owner-api") return unauthorizedResponse();
    return redirectToSignIn({ returnBackUrl: req.url });
  },
  { signInUrl: SIGN_IN_PATH, signUpUrl: SIGN_UP_PATH },
);

export const config = {
  matcher: [
    // Skip Next.js internals, static files (unless found in search params), and
    // the widget's public surface: /embed runs inside customers' sites and
    // /api/widget/* is called from them. Neither needs auth (project.md §6.5, §8).
    "/((?!_next|embed(?:/|$)|api/widget(?:/|$)|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for the other API routes, so `auth()` has a session there.
    "/(api(?!/widget(?:/|$))|trpc)(.*)",
  ],
};
