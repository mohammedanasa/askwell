import type { Metadata } from "next";
import { EmbedPanel } from "../../components/embed/EmbedPanel";

export const metadata: Metadata = {
  title: "Chat",
  robots: { index: false, follow: false },
};

/**
 * The chat panel inside the widget's iframe (`/embed?key=…&origin=…`).
 * Static and Clerk-free: the panel reads its params on the client.
 */
export default function EmbedPage() {
  return (
    <div data-theme="light">
      <EmbedPanel />
    </div>
  );
}
