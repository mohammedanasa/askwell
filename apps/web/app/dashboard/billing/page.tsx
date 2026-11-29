import { auth } from "@clerk/nextjs/server";
import { EmptyState } from "../../../components/EmptyState";
import { PageTitle } from "../PageTitle";

export default async function BillingPage() {
  await auth.protect();
  return (
    <>
      <PageTitle>Billing</PageTitle>
      <EmptyState
        title="Nothing to show yet"
        body="Your plan and upgrade options will appear here."
      />
    </>
  );
}
