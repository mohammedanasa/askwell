/** How long the mock "thinks" before answering, in ms. */
export const MOCK_REPLY_DELAY_MS = 800;

export const MOCK_REPLY =
  "Thanks for your message! This is a preview reply. Real answers from your docs arrive soon.";

/** A canned answer after a short delay, so the typing state shows. Phase 2 only. */
export function mockReply(_message: string, delayMs = MOCK_REPLY_DELAY_MS): Promise<string> {
  return new Promise((resolve) => setTimeout(() => resolve(MOCK_REPLY), delayMs));
}
