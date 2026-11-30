import { redirect } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

/** A project opens on its Install tab. The layout has already checked ownership. */
export default async function ProjectPage({ params }: Props) {
  redirect(`/dashboard/projects/${encodeURIComponent((await params).id)}/install`);
}
