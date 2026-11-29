import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthPage } from "../../../components/auth/AuthPage";

export default function SignInPage() {
  return (
    <AuthPage>
      {/* SignIn reads the URL, so it renders inside Suspense. */}
      <Suspense>
        <SignIn />
      </Suspense>
    </AuthPage>
  );
}
