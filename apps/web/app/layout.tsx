import type { Metadata } from "next";
import type { ReactNode } from "react";
import { APP_NAME } from "@askwell/shared";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: `${APP_NAME} is an AI support chat widget that answers visitors from your own docs.`,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {/* No ClerkProvider here: /embed runs inside customers' sites and must load no
            Clerk JS. Pages that need Clerk wrap themselves (see lib/auth/clerk.ts). */}
        {children}
      </body>
    </html>
  );
}
