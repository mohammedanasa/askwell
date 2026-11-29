"use client";

import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <EmptyState
      title="Something went wrong"
      description="This page couldn't load. Try again, and if it keeps happening, refresh the page."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
