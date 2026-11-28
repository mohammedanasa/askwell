import { GlassPanel } from "../../components/GlassPanel";
import { Section } from "../../components/Section";

// Rendered as a text child, so React escapes it: it is never parsed as HTML.
export const INSTALL_SNIPPET = '<script src=".../widget.js" data-key="pk_..."></script>';

export function Install() {
  return (
    <Section
      id="install"
      title="Install in one line"
      intro="Paste the snippet into your page. Each project gets its own key."
    >
      <GlassPanel className="p-5 sm:p-6">
        <pre className="font-mono text-sm break-words whitespace-pre-wrap">
          <code>{INSTALL_SNIPPET}</code>
        </pre>
      </GlassPanel>
    </Section>
  );
}
