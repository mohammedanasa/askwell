import { APP_NAME } from "@askwell/shared";
import { GlassPanel } from "../../components/GlassPanel";
import { Section } from "../../components/Section";

const visitor = "ml-auto w-fit max-w-[85%] rounded-panel bg-primary px-4 py-2.5 text-primary-fg";
const bot = "mr-auto w-fit max-w-[85%] rounded-panel border border-line bg-surface px-4 py-2.5";

// A picture of the widget, not a working one. The real widget replaces it in Phase 6.
export function Demo() {
  return (
    <Section id="demo" title="Live demo" intro="A preview of the chat panel your visitors see.">
      <figure className="mx-auto max-w-sm">
        <div
          role="img"
          aria-label="Example chat: a visitor asks about the free plan and the bot answers."
          className="select-none"
        >
          <GlassPanel className="overflow-hidden text-sm">
            <div className="border-b border-line px-5 py-4 font-semibold">Ask us anything</div>
            <div className="space-y-3 p-5">
              <p className={bot}>Hi! How can I help?</p>
              <p className={visitor}>Is there a free plan?</p>
              <p className={bot}>Yes. You can start free with one project.</p>
              <p className={visitor}>How do I add it to my site?</p>
              <p className={bot}>Copy one script tag and paste it into your page.</p>
            </div>
            <div className="border-t border-line p-4">
              <div className="flex items-center justify-between rounded-control border border-line py-2 pr-2 pl-4 text-muted">
                <span>Type a message…</span>
                <span className="rounded-control bg-primary px-3 py-1 text-primary-fg">Send</span>
              </div>
              <p className="mt-3 text-center text-xs text-muted">Powered by {APP_NAME}</p>
            </div>
          </GlassPanel>
        </div>
        <figcaption className="mt-4 text-center text-sm text-muted">
          Illustration only. This chat does not send messages.
        </figcaption>
      </figure>
    </Section>
  );
}
