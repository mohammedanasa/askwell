/** Dashboard navigation. Per-project pages join in Phase 2. */
export const DASHBOARD_NAV = [
  { href: "/dashboard", label: "Projects" },
  { href: "/dashboard/billing", label: "Billing" },
] as const;

/** The nav item for `pathname`: the longest href that is the path or a parent of it. */
export function activeNavHref(pathname: string): string | undefined {
  return DASHBOARD_NAV.map((item) => item.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}
