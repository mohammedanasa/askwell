import type { ReactNode } from "react";

/** Plain centered page for Clerk's sign-in and sign-up (default Clerk look). */
export function AuthPage({ children }: { children: ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center px-4 py-12">{children}</main>;
}
