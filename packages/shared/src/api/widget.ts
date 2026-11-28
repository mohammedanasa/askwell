// Public widget routes (project.md §8 "Public"). Never expose owner_id / clerk_user_id here.
import { z } from "zod";
import { MAX_MESSAGE_CHARS } from "../limits";
import { WidgetConfigSchema } from "../widget";
import { PublicKeySchema, UuidSchema } from "./common";

// GET /api/widget/config?key=pk_...
export const WidgetConfigQuerySchema = z.object({ key: PublicKeySchema });
export type WidgetConfigQuery = z.infer<typeof WidgetConfigQuerySchema>;

/** Config with the plan applied on the server (Free gets defaults + badge). */
export const WidgetConfigResponseSchema = z.strictObject({ config: WidgetConfigSchema });
export type WidgetConfigResponse = z.infer<typeof WidgetConfigResponseSchema>;

// POST /api/widget/chat
export const VisitorIdSchema = z.string().trim().min(1).max(128);

export const WidgetChatInputSchema = z.strictObject({
  key: PublicKeySchema,
  visitorId: VisitorIdSchema,
  conversationId: UuidSchema.optional(),
  message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
});
export type WidgetChatInput = z.infer<typeof WidgetChatInputSchema>;

export const WidgetChatResponseSchema = z.strictObject({
  conversationId: UuidSchema,
  reply: z.string(),
});
export type WidgetChatResponse = z.infer<typeof WidgetChatResponseSchema>;
