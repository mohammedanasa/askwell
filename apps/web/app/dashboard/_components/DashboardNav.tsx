"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../../../components/cx";
import { activeHref, NAV_ITEMS } from "./nav-items";

/** A row of tabs on small screens, a vertical list from `md` up. */
export function DashboardNav() {
  const current = activeHref(usePathname());
  return (
    <nav aria-label="Dashboard">
      <ul className="flex gap-1 overflow-x-auto md:flex-col">
        {NAV_ITEMS.map((item) => {
          const active = item.href === current;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center rounded-control px-4 text-sm whitespace-nowrap motion-safe:transition",
                  active ? "bg-primary text-primary-fg" : "text-muted hover:bg-glow hover:text-fg",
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
