"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../cx";
import { activeNavHref, DASHBOARD_NAV } from "./nav-items";

/** A row of tabs below `md`, a vertical list beside the content from `md` up. */
export function DashboardNav() {
  const active = activeNavHref(usePathname());
  return (
    <nav aria-label="Dashboard">
      <ul className="flex gap-1 md:flex-col">
        {DASHBOARD_NAV.map((item) => {
          const current = item.href === active;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center rounded-control px-4 text-sm motion-safe:transition",
                  current ? "bg-primary text-primary-fg" : "text-muted hover:bg-glow hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
