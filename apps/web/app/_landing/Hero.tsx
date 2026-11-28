import { APP_NAME } from "@askwell/shared";
import { Button } from "../../components/Button";
import { Container } from "../../components/Container";

export function Hero() {
  return (
    <section id="hero" aria-labelledby="hero-title" className="pt-24 pb-16 sm:pt-36 sm:pb-24">
      <Container className="text-center motion-safe:animate-enter">
        <p className="glass inline-block rounded-pill px-4 py-1.5 text-sm text-muted">{APP_NAME}</p>
        <h1
          id="hero-title"
          className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl"
        >
          AI support chat that answers from your own docs
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-pretty text-muted">
          Add your product info, paste one script tag, and {APP_NAME} answers your visitors’
          questions on your website.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/sign-up">Start free</Button>
          <Button href="#how-it-works" variant="secondary">
            See how it works
          </Button>
        </div>
      </Container>
    </section>
  );
}
