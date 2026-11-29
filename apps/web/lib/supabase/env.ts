/**
 * Env readers for the Supabase clients. Each reads at call time, never at
 * import, so the build and CI pass with no env set.
 *
 * `SUPABASE_SECRET_KEY` is deliberately not read here: only `service.ts` may
 * touch it (docs/project.md §9 "Secrets").
 */

export class MissingEnvError extends Error {
  constructor(readonly variable: string) {
    super(`Missing environment variable: ${variable}`);
    this.name = "MissingEnvError";
  }
}

/** Returns the value of `name`, or throws `MissingEnvError` naming it. */
export function requireEnv(name: string, value: string | undefined): string {
  if (!value) throw new MissingEnvError(name);
  return value;
}

// Next.js inlines NEXT_PUBLIC_* only when accessed literally as
// `process.env.NEXT_PUBLIC_X`, so these can't go through a dynamic lookup.
export function supabaseUrl(): string {
  return requireEnv(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
}

export function supabasePublishableKey(): string {
  return requireEnv(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
