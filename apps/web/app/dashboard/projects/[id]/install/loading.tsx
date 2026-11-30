import { GlassPanel } from "../../../../../components/GlassPanel";

export default function InstallLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-safe:animate-pulse">
        <GlassPanel className="h-40" />
        <GlassPanel className="h-32" />
      </div>
    </div>
  );
}
