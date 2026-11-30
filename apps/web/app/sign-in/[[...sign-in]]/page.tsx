import { Suspense } from "react";
import { ClerkProvider, SignIn } from "@clerk/nextjs";
import { CLERK_PROVIDER_PROPS } from "../../../lib/auth/clerk";
import { AuthPage } from "../../../components/auth/AuthPage";

export default function SignInPage() {
  return (
    <ClerkProvider {...CLERK_PROVIDER_PROPS}>
      <AuthPage>
        {/* SignIn reads the URL, so it renders inside Suspense. */}
        <Suspense>
          <SignIn />
        </Suspense>
      </AuthPage>
    </ClerkProvider>
  );
}
