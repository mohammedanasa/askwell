export interface NavItem {
  href: string;
  label: string;
}

/** Account-level pages. Per-project pages join in Phase 2. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Projects" },
  { href: "/dashboard/billing", label: "Billing" },
];

/** The nav item for this path: the longest href that is the path or a parent of it. */
export function activeHref(pathname: string, items: NavItem[] = NAV_ITEMS): string | undefined {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
