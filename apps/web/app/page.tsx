import { ClerkProvider } from "@clerk/nextjs";
import { CLERK_PROVIDER_PROPS } from "../lib/auth/clerk";
import { Demo } from "./_landing/Demo";
import { Footer } from "./_landing/Footer";
import { Header } from "./_landing/Header";
import { Hero } from "./_landing/Hero";
import { HowItWorks } from "./_landing/HowItWorks";
import { Install } from "./_landing/Install";
import { Pricing } from "./_landing/Pricing";

export default function Home() {
  return (
    // The header shows Sign in / Dashboard, so the landing page loads Clerk.
    <ClerkProvider {...CLERK_PROVIDER_PROPS}>
      <div data-theme="dark" className="relative isolate min-h-screen overflow-clip bg-bg text-fg">
        {/* Soft light behind the glass panels, so their blur has something to show. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-pill bg-glow blur-glow" />
          <div className="absolute top-[40%] -left-48 size-[28rem] rounded-pill bg-glow blur-glow" />
          <div className="absolute top-[70%] -right-48 size-[28rem] rounded-pill bg-glow blur-glow" />
        </div>
        <Header />
        <main>
          <Hero />
          <HowItWorks />
          <Demo />
          <Pricing />
          <Install />
        </main>
        <Footer />
      </div>
    </ClerkProvider>
  );
}
