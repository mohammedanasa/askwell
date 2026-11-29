import { GlassPanel } from "../../components/GlassPanel";

export default function DashboardLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="mb-6 h-8 w-40 rounded-control bg-glow" />
        <GlassPanel className="h-56" />
      </div>
    </div>
  );
}
