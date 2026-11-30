import { auth } from "@clerk/nextjs/server";
import { GlassPanel } from "../../../../../components/GlassPanel";
import { CopyButton } from "../../../../../components/projects/CopyButton";
import { installSnippet } from "../../../../../components/projects/install-snippet";
import { getAppUrl } from "../../../../../lib/app-url";
import { loadProject } from "../project";

type Props = { params: Promise<{ id: string }> };

const STEPS = [
  "Copy the snippet.",
  "Paste it into your site's HTML, just before the closing </body> tag.",
  "Reload your site. The chat button appears in the corner.",
];

export default async function InstallPage({ params }: Props) {
  await auth.protect();
  const project = await loadProject((await params).id);
  const snippet = installSnippet(getAppUrl(), project.publicKey);

  return (
    <div className="flex flex-col gap-6">
      <GlassPanel className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="font-semibold">Install snippet</h2>
          <p className="mt-1 text-sm text-muted">
            Add this script tag to every page that should show the chat.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          {/* A text node: React escapes it, so the snippet is never parsed as HTML. */}
          <pre className="min-w-0 flex-1 overflow-x-auto rounded-control border border-line bg-surface p-3 text-xs leading-relaxed sm:text-sm">
            <code>{snippet}</code>
          </pre>
          <CopyButton text={snippet} />
        </div>
      </GlassPanel>

      <GlassPanel className="p-5">
        <h2 className="font-semibold">How to install</h2>
        <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm text-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </GlassPanel>
    </div>
  );
}
