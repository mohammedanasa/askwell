import { auth } from "@clerk/nextjs/server";
import { EmptyState } from "../../../components/EmptyState";
import { PageHeader } from "../_components/PageHeader";

export default async function BillingPage() {
  await auth.protect();
  return (
    <>
      <PageHeader title="Billing" />
      <EmptyState
        title="Billing is coming soon"
        description="You're on the Free plan. Plans and upgrades will show here."
      />
    </>
  );
}
