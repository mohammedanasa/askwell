import type { Project } from "@askwell/shared";
import Link from "next/link";
import { GlassPanel } from "../GlassPanel";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** "Created Nov 30, 2026", in UTC so server and browser agree. */
export function createdLabel(createdAt: string): string {
  return `Created ${dateFormat.format(new Date(createdAt))}`;
}

/** The owner's projects as cards linking to each project. */
export function ProjectList({ projects }: { projects: Project[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id}>
          <GlassPanel className="h-full motion-safe:transition hover:bg-glow">
            <Link
              href={`/dashboard/projects/${project.id}`}
              className="flex h-full flex-col gap-1 rounded-panel p-5"
            >
              <span className="truncate font-semibold">{project.name}</span>
              <span className="text-sm text-muted">{createdLabel(project.createdAt)}</span>
            </Link>
          </GlassPanel>
        </li>
      ))}
    </ul>
  );
}
