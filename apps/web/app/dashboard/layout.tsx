import type { ReactNode } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { APP_NAME } from "@askwell/shared";
import { DashboardNav } from "../../components/dashboard/DashboardNav";

// Each page calls auth.protect() itself; this layout holds no data.
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="light" className="relative isolate min-h-screen overflow-clip bg-bg text-fg">
      {/* Soft shade behind the glass panels, so their blur has something to show. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -right-40 size-[32rem] rounded-pill bg-glow blur-glow" />
        <div className="absolute bottom-0 -left-40 size-[28rem] rounded-pill bg-glow blur-glow" />
      </div>

      <header className="sticky top-0 z-10 border-b border-glass-line bg-glass backdrop-blur-glass">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" className="text-base font-semibold tracking-tight">
            {APP_NAME}
          </Link>
          <UserButton />
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:gap-8 md:py-10">
        <aside className="md:w-48 md:shrink-0">
          <DashboardNav />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
