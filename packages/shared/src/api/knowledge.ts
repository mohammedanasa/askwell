// Owner knowledge routes (project.md §6.4, §8).
import { z } from "zod";
import {
  type KnowledgeFileType,
  MAX_KNOWLEDGE_FILE_BYTES,
  MAX_KNOWLEDGE_TEXT_CHARS,
  MAX_TITLE_CHARS,
  knowledgeFileTypeOf,
} from "../limits";
import { IsoDateSchema, UuidSchema } from "./common";

/** `text` = pasted text; the rest are file types (KNOWLEDGE_FILE_TYPES). */
export const KNOWLEDGE_SOURCE_TYPES = ["text", "pdf", "md", "txt"] as const satisfies readonly (
  "text" | KnowledgeFileType
)[];
export const KnowledgeSourceTypeSchema = z.enum(KNOWLEDGE_SOURCE_TYPES);
export type KnowledgeSourceType = z.infer<typeof KnowledgeSourceTypeSchema>;

export const KNOWLEDGE_SOURCE_STATUSES = ["uploading", "processing", "ready", "failed"] as const;
export const KnowledgeSourceStatusSchema = z.enum(KNOWLEDGE_SOURCE_STATUSES);
export type KnowledgeSourceStatus = z.infer<typeof KnowledgeSourceStatusSchema>;

export const KnowledgeSourceSchema = z.object({
  id: UuidSchema,
  projectId: UuidSchema,
  title: z.string(),
  type: KnowledgeSourceTypeSchema,
  status: KnowledgeSourceStatusSchema,
  createdAt: IsoDateSchema,
});
export type KnowledgeSource = z.infer<typeof KnowledgeSourceSchema>;

export const KnowledgeTitleSchema = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(MAX_TITLE_CHARS);

// POST /api/projects/:id/knowledge (paste text)
export const CreateKnowledgeTextInputSchema = z.strictObject({
  title: KnowledgeTitleSchema,
  content: z.string().trim().min(1, "Text is required").max(MAX_KNOWLEDGE_TEXT_CHARS),
});
export type CreateKnowledgeTextInput = z.infer<typeof CreateKnowledgeTextInputSchema>;
export const CreateKnowledgeTextResponseSchema = z.object({ source: KnowledgeSourceSchema });
export type CreateKnowledgeTextResponse = z.infer<typeof CreateKnowledgeTextResponseSchema>;

// POST /api/projects/:id/knowledge/upload-url
// Declared name and size are checked here; the server derives the type and MIME from the extension.
export const CreateUploadUrlInputSchema = z.strictObject({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine(
      (name) => knowledgeFileTypeOf(name) !== null,
      "Only PDF, Markdown and TXT files are allowed",
    ),
  size: z.number().int().positive().max(MAX_KNOWLEDGE_FILE_BYTES, "File is larger than 10 MB"),
  /** Defaults to the file name on the server when omitted. */
  title: KnowledgeTitleSchema.optional(),
});
export type CreateUploadUrlInput = z.infer<typeof CreateUploadUrlInputSchema>;

/** One-time signed upload: use with supabase-js `uploadToSignedUrl(path, token, file)`. */
export const CreateUploadUrlResponseSchema = z.object({
  source: KnowledgeSourceSchema,
  signedUrl: z.url(),
  path: z.string(),
  token: z.string(),
});
export type CreateUploadUrlResponse = z.infer<typeof CreateUploadUrlResponseSchema>;

// POST /api/projects/:id/knowledge/finalize
export const FinalizeKnowledgeInputSchema = z.strictObject({ sourceId: UuidSchema });
export type FinalizeKnowledgeInput = z.infer<typeof FinalizeKnowledgeInputSchema>;
export const FinalizeKnowledgeResponseSchema = z.object({ source: KnowledgeSourceSchema });
export type FinalizeKnowledgeResponse = z.infer<typeof FinalizeKnowledgeResponseSchema>;

// DELETE /api/knowledge/:id
export const DeleteKnowledgeResponseSchema = z.object({ id: UuidSchema });
export type DeleteKnowledgeResponse = z.infer<typeof DeleteKnowledgeResponseSchema>;
