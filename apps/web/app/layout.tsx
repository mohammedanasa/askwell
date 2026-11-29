import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { APP_NAME } from "@askwell/shared";
import { AFTER_AUTH_URL, SIGN_IN_URL, SIGN_UP_URL } from "../lib/auth/routes";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: `${APP_NAME} is an AI support chat widget that answers visitors from your own docs.`,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ClerkProvider
          signInUrl={SIGN_IN_URL}
          signUpUrl={SIGN_UP_URL}
          signInFallbackRedirectUrl={AFTER_AUTH_URL}
          signUpFallbackRedirectUrl={AFTER_AUTH_URL}
          afterSignOutUrl={SIGN_IN_URL}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
