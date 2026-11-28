// Input and abuse limits (project.md §6.4, §6.6, §9).

/** Max characters in one visitor chat message. */
export const MAX_MESSAGE_CHARS = 1000;

/** Max size of an uploaded knowledge file. The Storage bucket enforces the same. */
export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024;

/** Max characters in one pasted knowledge text. */
export const MAX_KNOWLEDGE_TEXT_CHARS = 200_000;

/** Max characters in a project name or a knowledge source title. */
export const MAX_NAME_CHARS = 100;
export const MAX_TITLE_CHARS = 200;

/** Allowed knowledge file types: extension and the MIME type stored in the bucket. */
export const KNOWLEDGE_FILE_TYPES = {
  pdf: { extension: ".pdf", mimeType: "application/pdf" },
  md: { extension: ".md", mimeType: "text/markdown" },
  txt: { extension: ".txt", mimeType: "text/plain" },
} as const;

export type KnowledgeFileType = keyof typeof KNOWLEDGE_FILE_TYPES;
export const KNOWLEDGE_FILE_TYPE_NAMES = Object.keys(KNOWLEDGE_FILE_TYPES) as KnowledgeFileType[];

/** File type from a file name's extension (case-insensitive), or null if not allowed. */
export function knowledgeFileTypeOf(fileName: string): KnowledgeFileType | null {
  const lower = fileName.toLowerCase();
  for (const type of KNOWLEDGE_FILE_TYPE_NAMES) {
    const { extension } = KNOWLEDGE_FILE_TYPES[type];
    if (lower.endsWith(extension) && lower.length > extension.length) return type;
  }
  return null;
}

/** Chat messages per minute per public key + IP (Arcjet). */
export const CHAT_RATE_LIMIT_PER_MINUTE = 20;

/** Chunks retrieved per question (`match_chunks`). */
export const CHAT_MATCH_COUNT = 5;
