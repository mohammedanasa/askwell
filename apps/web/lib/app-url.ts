/**
 * The app's public origin, used in the install snippet (project.md §6.9, §11).
 *
 * `NEXT_PUBLIC_APP_URL` if set; otherwise `https://${VERCEL_URL}` on Vercel
 * (so a preview links to itself); otherwise `http://localhost:3000`.
 * Never ends with a slash.
 */
export function getAppUrl(env: Record<string, string | undefined> = process.env): string {
  const configured = env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return stripTrailingSlash(configured);

  const vercel = env.VERCEL_URL?.trim();
  if (vercel) return stripTrailingSlash(`https://${vercel}`);

  return "http://localhost:3000";
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}
