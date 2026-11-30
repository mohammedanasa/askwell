import type { ReactNode } from "react";
import Link from "next/link";
import { ClerkProvider, UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { Logo } from "../../components/Logo";
import { DashboardNav } from "../../components/dashboard/DashboardNav";
import { ensureAccount } from "../../lib/accounts";
import { CLERK_PROVIDER_PROPS } from "../../lib/auth/clerk";

/** True once the owner's `accounts` row exists (created on first visit). */
async function accountReady(): Promise<boolean> {
  // The user ID comes only from Clerk's server session.
  const { userId } = await auth.protect();
  try {
    await ensureAccount(userId);
    return true;
  } catch (error) {
    console.error("dashboard: ensureAccount failed", error);
    return false;
  }
}

/**
 * Shown in place of the page when the account row can't be created.
 * `error.tsx` sits inside this layout, so it can't catch this layout's errors;
 * this mirrors its look and copy instead.
 */
function AccountError() {
  return (
    <div role="alert">
      <EmptyState
        title="Something went wrong"
        body="We couldn't set up your account. Try again, and if it keeps happening, reload the page."
        action={
          // A plain GET form does a full page load, so this layout renders
          // again and retries setup. A <Link> would keep the failed layout.
          <form action="/dashboard">
            <Button type="submit">Try again</Button>
          </form>
        }
      />
    </div>
  );
}

// Each page also calls auth.protect() itself.
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const ready = await accountReady();
  return (
    <ClerkProvider {...CLERK_PROVIDER_PROPS}>
      <div data-theme="light" className="relative isolate min-h-screen overflow-clip bg-bg text-fg">
        {/* Soft shade behind the glass panels, so their blur has something to show. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 -right-40 size-[32rem] rounded-pill bg-glow blur-glow" />
          <div className="absolute bottom-0 -left-40 size-[28rem] rounded-pill bg-glow blur-glow" />
        </div>

        <header className="sticky top-0 z-10 border-b border-glass-line bg-glass backdrop-blur-glass">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/dashboard" className="rounded-control text-base">
              <Logo />
            </Link>
            <UserButton />
          </div>
        </header>

        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:gap-8 md:py-10">
          <aside className="md:w-48 md:shrink-0">
            <DashboardNav />
          </aside>
          <main className="min-w-0 flex-1">{ready ? children : <AccountError />}</main>
        </div>
      </div>
    </ClerkProvider>
  );
}
