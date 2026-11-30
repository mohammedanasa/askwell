import Link from "next/link";
import { isPlanLimit, type ApiFailure } from "./api";

/**
 * An API error under a form. Shows the server's own message; a plan-limit
 * refusal also links to Billing (the limit itself is never decided here).
 */
export function FormError({ error }: { error: ApiFailure | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-muted">
      <span className="text-fg">{error.message}</span>
      {isPlanLimit(error) ? (
        <>
          {" "}
          <Link
            href="/dashboard/billing"
            className="font-medium text-fg underline underline-offset-4"
          >
            See plans
          </Link>
        </>
      ) : null}
    </p>
  );
}
