import { GlassPanel } from "../../components/GlassPanel";

export default function Loading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="mb-6 h-8 w-40 rounded-control bg-glow motion-safe:animate-pulse" />
      <GlassPanel className="h-64 motion-safe:animate-pulse" />
    </div>
  );
}
