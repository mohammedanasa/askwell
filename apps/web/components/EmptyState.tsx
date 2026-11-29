import type { ReactNode } from "react";
import { GlassPanel } from "./GlassPanel";

type Props = { title: string; body: string; action?: ReactNode };

/** A centered glass panel for screens with nothing to show yet. */
export function EmptyState({ title, body, action }: Props) {
  return (
    <GlassPanel className="flex flex-col items-center px-6 py-16 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted">{body}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </GlassPanel>
  );
}
