import { auth } from "@clerk/nextjs/server";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "./_components/PageHeader";

export default async function ProjectsPage() {
  await auth.protect();
  return (
    <>
      <PageHeader title="Projects" />
      <EmptyState
        title="No projects yet"
        description="A project is one website with its own chat widget and knowledge. Create one to get started."
        action={<Button disabled>Create project</Button>}
      />
    </>
  );
}
