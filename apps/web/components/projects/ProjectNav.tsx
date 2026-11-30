"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../cx";

/** Per-project tabs. Later phases add Knowledge, Conversations, Customize and Usage. */
export function projectNavItems(id: string) {
  return [{ href: `/dashboard/projects/${id}/install`, label: "Install" }] as const;
}

export function ProjectNav({ id }: { id: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Project">
      <ul className="flex gap-1 overflow-x-auto border-b border-line">
        {projectNavItems(id).map((item) => {
          const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "-mb-px flex min-h-11 items-center border-b-2 px-4 text-sm motion-safe:transition",
                  current
                    ? "border-fg font-medium text-fg"
                    : "border-transparent text-muted hover:text-fg",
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
