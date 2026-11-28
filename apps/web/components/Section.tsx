import type { ReactNode } from "react";
import { Container } from "./Container";
import { ScrollReveal } from "./ScrollReveal";

interface SectionProps {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
}

/** A titled page section that fades in when scrolled to. */
export function Section({ id, title, intro, children }: SectionProps) {
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className="py-16 sm:py-24">
      <Container>
        <ScrollReveal>
          <h2 id={headingId} className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h2>
          {intro && <p className="mt-3 max-w-xl text-muted">{intro}</p>}
          <div className="mt-10">{children}</div>
        </ScrollReveal>
      </Container>
    </section>
  );
}
