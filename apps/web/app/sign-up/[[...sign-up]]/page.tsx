import { Suspense } from "react";
import { ClerkProvider, SignUp } from "@clerk/nextjs";
import { CLERK_PROVIDER_PROPS } from "../../../lib/auth/clerk";
import { AuthPage } from "../../../components/auth/AuthPage";

export default function SignUpPage() {
  return (
    <ClerkProvider {...CLERK_PROVIDER_PROPS}>
      <AuthPage>
        {/* SignUp reads the URL, so it renders inside Suspense. */}
        <Suspense>
          <SignUp />
        </Suspense>
      </AuthPage>
    </ClerkProvider>
  );
}
