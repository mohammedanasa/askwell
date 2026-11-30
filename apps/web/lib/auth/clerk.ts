import { AFTER_AUTH_PATH, SIGN_IN_PATH, SIGN_UP_PATH } from "./routes";

/**
 * Props for every `<ClerkProvider>`. The root layout doesn't load Clerk, so
 * `/embed` (inside customers' sites) ships no Clerk JS. Each surface that
 * needs Clerk wraps itself instead: the landing page, sign-in, sign-up and
 * the dashboard layout.
 */
export const CLERK_PROVIDER_PROPS = {
  signInUrl: SIGN_IN_PATH,
  signUpUrl: SIGN_UP_PATH,
  signInFallbackRedirectUrl: AFTER_AUTH_PATH,
  signUpFallbackRedirectUrl: AFTER_AUTH_PATH,
  afterSignOutUrl: SIGN_IN_PATH,
} as const;
