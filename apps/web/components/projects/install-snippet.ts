/**
 * The install snippet for a project (project.md §6.5, §6.9). Plain text: the
 * page renders it as a text node, never as HTML.
 */
export function installSnippet(appUrl: string, publicKey: string): string {
  const origin = appUrl.replace(/\/+$/, "");
  return `<script src="${origin}/widget.js" data-key="${publicKey}" async></script>`;
}
