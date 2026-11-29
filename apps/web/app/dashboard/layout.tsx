import type { ReactNode } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { APP_NAME } from "@askwell/shared";
import { DashboardNav } from "./_components/DashboardNav";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="relative isolate min-h-screen bg-bg text-fg">
      {/* Soft light behind the glass panels, so their blur has something to show. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -left-40 size-[32rem] rounded-pill bg-glow blur-glow" />
        <div className="absolute -right-40 -bottom-40 size-[32rem] rounded-pill bg-glow blur-glow" />
      </div>

      <header className="sticky top-0 z-10 border-b border-glass-line bg-glass backdrop-blur-glass">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" className="font-semibold tracking-tight">
            {APP_NAME}
          </Link>
          <UserButton />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:gap-10 md:py-10">
        <aside className="md:w-48 md:shrink-0">
          <DashboardNav />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
