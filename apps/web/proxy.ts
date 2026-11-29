import { clerkMiddleware } from "@clerk/nextjs/server";
import { classifyRoute, SIGN_IN_URL, SIGN_UP_URL } from "./lib/auth/routes";
import { unauthorizedResponse } from "./lib/auth/unauthorized";

// Early gate only: signed-out visitors to owner pages go to sign-in, and
// signed-out callers of owner API routes get a 401. Each page and route
// handler still checks the session itself (`auth.protect()` / `auth()`).
export default clerkMiddleware(
  async (auth, req) => {
    const kind = classifyRoute(req.nextUrl.pathname);
    if (kind === "public") return;

    const { isAuthenticated, redirectToSignIn } = await auth();
    if (isAuthenticated) return;

    if (kind === "owner-api") return unauthorizedResponse();
    return redirectToSignIn({ returnBackUrl: req.url });
  },
  { signInUrl: SIGN_IN_URL, signUpUrl: SIGN_UP_URL },
);

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
