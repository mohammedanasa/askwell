import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthPage } from "../../../components/auth/AuthPage";

export default function SignUpPage() {
  return (
    <AuthPage>
      {/* SignUp reads the URL, so it renders inside Suspense. */}
      <Suspense>
        <SignUp />
      </Suspense>
    </AuthPage>
  );
}
