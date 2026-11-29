import { auth } from "@clerk/nextjs/server";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { PageTitle } from "./PageTitle";

export default async function ProjectsPage() {
  await auth.protect();
  return (
    <>
      <PageTitle>Projects</PageTitle>
      <EmptyState
        title="No projects yet"
        body="A project is one website with its own chat widget and knowledge. Create one to get started."
        action={<Button disabled>Create project</Button>}
      />
    </>
  );
}
