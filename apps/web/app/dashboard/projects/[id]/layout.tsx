import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { DeleteProject } from "../../../../components/projects/DeleteProject";
import { ProjectNav } from "../../../../components/projects/ProjectNav";
import { RenameProject } from "../../../../components/projects/RenameProject";
import { loadProject } from "./project";

type Props = { children: ReactNode; params: Promise<{ id: string }> };

/** A project's header (name + rename), its sub-nav, the page, and the danger zone. */
export default async function ProjectLayout({ children, params }: Props) {
  await auth.protect();
  const project = await loadProject((await params).id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/dashboard" className="w-fit rounded-control text-sm text-muted hover:text-fg">
          ← Projects
        </Link>
        <RenameProject key={project.name} id={project.id} name={project.name} />
      </div>
      <ProjectNav id={project.id} />
      <div>{children}</div>
      <DeleteProject id={project.id} name={project.name} />
    </div>
  );
}
