import { GlassPanel } from "../../components/GlassPanel";
import { Section } from "../../components/Section";

const steps = [
  {
    title: "Add your knowledge",
    text: "Paste text, or upload a PDF, Markdown or TXT file about your product.",
  },
  {
    title: "Copy one script tag",
    text: "Paste it into your website. The chat button appears on your pages.",
  },
  {
    title: "Visitors get answers",
    text: "The bot answers from your info, and says when it doesn’t know.",
  },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" title="How it works">
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title}>
            <GlassPanel className="h-full p-6">
              <span
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-pill border border-line text-sm"
              >
                {index + 1}
              </span>
              <h3 className="mt-5 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted">{step.text}</p>
            </GlassPanel>
          </li>
        ))}
      </ol>
    </Section>
  );
}
