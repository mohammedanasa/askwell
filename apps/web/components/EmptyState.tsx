import type { ReactNode } from "react";
import { GlassPanel } from "./GlassPanel";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

/** A centered glass panel for screens with nothing to show yet. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <GlassPanel className="flex flex-col items-center px-6 py-14 text-center sm:py-20">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </GlassPanel>
  );
}
