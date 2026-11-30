import { Button } from "../../../components/Button";
import { EmptyState } from "../../../components/EmptyState";

/** Shown for a missing project, someone else's, or a malformed ID: the same page for all three. */
export default function ProjectNotFound() {
  return (
    <EmptyState
      title="Project not found"
      body="This project doesn't exist or isn't yours."
      action={<Button href="/dashboard">Back to projects</Button>}
    />
  );
}
