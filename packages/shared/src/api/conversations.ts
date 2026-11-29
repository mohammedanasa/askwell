// Owner conversation routes (project.md §6.7, §8).
import { z } from "zod";
import { IsoDateSchema, UuidSchema } from "./common";

export const MESSAGE_ROLES = ["visitor", "bot"] as const;
export const MessageRoleSchema = z.enum(MESSAGE_ROLES);
export type MessageRole = z.infer<typeof MessageRoleSchema>;

export const MAX_PREVIEW_CHARS = 120;

export const ConversationSummarySchema = z.object({
  id: UuidSchema,
  visitorId: z.string(),
  /** First visitor message, cut to MAX_PREVIEW_CHARS. Render as text. */
  preview: z.string(),
  messageCount: z.number().int().nonnegative(),
  createdAt: IsoDateSchema,
  lastMessageAt: IsoDateSchema,
});
export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

// GET /api/projects/:id/conversations (newest first)
export const ListConversationsResponseSchema = z.object({
  conversations: z.array(ConversationSummarySchema),
});
export type ListConversationsResponse = z.infer<typeof ListConversationsResponseSchema>;

export const ChatMessageSchema = z.object({
  id: UuidSchema,
  role: MessageRoleSchema,
  /** Render as text, never HTML. */
  body: z.string(),
  createdAt: IsoDateSchema,
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

// GET /api/conversations/:id (oldest message first)
export const ConversationThreadResponseSchema = z.object({
  conversation: z.object({
    id: UuidSchema,
    projectId: UuidSchema,
    visitorId: z.string(),
    createdAt: IsoDateSchema,
  }),
  messages: z.array(ChatMessageSchema),
});
export type ConversationThreadResponse = z.infer<typeof ConversationThreadResponseSchema>;
