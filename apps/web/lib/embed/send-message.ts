import type { WidgetChatInput, WidgetChatResponse } from "@askwell/shared";
import { mockReply } from "./mock-reply";

/**
 * The panel's one seam for sending a visitor message. Phase 2 answers with a
 * mock; Phase 3 replaces the body with `POST /api/widget/chat`, which takes
 * this same input and returns this same response (project.md §8).
 */
export async function sendMessage(input: WidgetChatInput): Promise<WidgetChatResponse> {
  return {
    conversationId: input.conversationId ?? crypto.randomUUID(),
    reply: await mockReply(input.message),
  };
}
