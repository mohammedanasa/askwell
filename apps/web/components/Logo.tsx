import { APP_NAME } from "@askwell/shared";
import { cx } from "./cx";

/**
 * The mark alone: a speech bubble with a question mark. Monochrome, drawn in
 * `currentColor`, so it takes the text color on dark and light pages.
 * `app/icon.svg` is the same drawing; change both to swap the logo.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cx("size-7 shrink-0", className)}
    >
      <path d="M16 4C9.4 4 4 8.7 4 14.5c0 3.3 1.7 6.2 4.4 8.1L7 28l6.2-3.1c.9.2 1.8.3 2.8.3 6.6 0 12-4.7 12-10.5S22.6 4 16 4Z" />
      <path d="M13 11.5a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.4" />
      <circle cx="16" cy="20" r="0.6" fill="currentColor" />
    </svg>
  );
}

/** The mark next to the APP_NAME wordmark. The text is the accessible name. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>{APP_NAME}</span>
    </span>
  );
}
