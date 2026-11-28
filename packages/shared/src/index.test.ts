import { describe, expect, it } from "vitest";
import {
  APP_NAME,
  ApiErrorSchema,
  CHAT_MATCH_COUNT,
  CHAT_RATE_LIMIT_PER_MINUTE,
  CreateKnowledgeTextInputSchema,
  CreateProjectInputSchema,
  CreateUploadUrlInputSchema,
  DEFAULT_WIDGET_CONFIG,
  FinalizeKnowledgeInputSchema,
  IdParamsSchema,
  KNOWLEDGE_FILE_TYPE_NAMES,
  KNOWLEDGE_FILE_TYPES,
  KNOWLEDGE_SOURCE_TYPES,
  MAX_KNOWLEDGE_FILE_BYTES,
  MAX_MESSAGE_CHARS,
  PLAN_LIMITS,
  RenameProjectInputSchema,
  UpdateWidgetConfigInputSchema,
  WidgetChatInputSchema,
  WidgetChatResponseSchema,
  WidgetConfigQuerySchema,
  WidgetConfigResponseSchema,
  WidgetConfigSchema,
  knowledgeFileTypeOf,
  ListProjectsResponseSchema,
  ConversationThreadResponseSchema,
  ListConversationsResponseSchema,
} from "./index";

const UUID = "3f1c2b8e-4d5a-4f6b-9c7d-8e9f0a1b2c3d";
const KEY = "pk_abcdEFGH1234";
const DATE = "2026-11-28T23:11:59.564+00:00";

describe("APP_NAME", () => {
  it("is Askwell", () => {
    expect(APP_NAME).toBe("Askwell");
  });
});

describe("PLAN_LIMITS", () => {
  it("matches project.md §5 exactly", () => {
    expect(PLAN_LIMITS).toEqual({
      free: { projects: 1, messagesPerMonth: 100, knowledgeSources: 3, customize: false },
      pro: { projects: 5, messagesPerMonth: 2000, knowledgeSources: 25, customize: true },
    });
  });
});

describe("limits", () => {
  it("has the agreed values", () => {
    expect(MAX_MESSAGE_CHARS).toBe(1000);
    expect(MAX_KNOWLEDGE_FILE_BYTES).toBe(10 * 1024 * 1024);
    expect(CHAT_RATE_LIMIT_PER_MINUTE).toBe(20);
    expect(CHAT_MATCH_COUNT).toBe(5);
    expect(KNOWLEDGE_FILE_TYPES).toEqual({
      pdf: { extension: ".pdf", mimeType: "application/pdf" },
      md: { extension: ".md", mimeType: "text/markdown" },
      txt: { extension: ".txt", mimeType: "text/plain" },
    });
  });

  it("source types are text + every file type", () => {
    expect([...KNOWLEDGE_SOURCE_TYPES].sort()).toEqual(
      ["text", ...KNOWLEDGE_FILE_TYPE_NAMES].sort(),
    );
  });

  it("knowledgeFileTypeOf reads the extension", () => {
    expect(knowledgeFileTypeOf("Guide.PDF")).toBe("pdf");
    expect(knowledgeFileTypeOf("notes.md")).toBe("md");
    expect(knowledgeFileTypeOf("a.txt")).toBe("txt");
    expect(knowledgeFileTypeOf("evil.pdf.exe")).toBeNull();
    expect(knowledgeFileTypeOf(".pdf")).toBeNull();
    expect(knowledgeFileTypeOf("doc.docx")).toBeNull();
  });
});

describe("widget config", () => {
  it("defaults match the task", () => {
    expect(DEFAULT_WIDGET_CONFIG).toEqual({
      buttonColor: "#000000",
      position: "bottom-right",
      label: "Chat with us",
      animation: "fade",
      headerText: "How can we help?",
      showBadge: true,
    });
    expect(WidgetConfigSchema.safeParse(DEFAULT_WIDGET_CONFIG).success).toBe(true);
  });

  it("refuses a bad position, animation or color", () => {
    expect(
      WidgetConfigSchema.safeParse({ ...DEFAULT_WIDGET_CONFIG, position: "center" }).success,
    ).toBe(false);
    expect(
      WidgetConfigSchema.safeParse({ ...DEFAULT_WIDGET_CONFIG, animation: "spin" }).success,
    ).toBe(false);
    expect(
      WidgetConfigSchema.safeParse({ ...DEFAULT_WIDGET_CONFIG, buttonColor: "red" }).success,
    ).toBe(false);
  });

  it("PATCH accepts a partial update and refuses empty, unknown or bad fields", () => {
    expect(UpdateWidgetConfigInputSchema.safeParse({ position: "top-left" }).success).toBe(true);
    expect(UpdateWidgetConfigInputSchema.safeParse({}).success).toBe(false);
    expect(UpdateWidgetConfigInputSchema.safeParse({ position: "middle" }).success).toBe(false);
    expect(UpdateWidgetConfigInputSchema.safeParse({ ownerId: "x" }).success).toBe(false);
  });
});

describe("public widget routes", () => {
  const chat = { key: KEY, visitorId: "v_123", message: "Hi" };

  it("config query needs a pk_ key", () => {
    expect(WidgetConfigQuerySchema.safeParse({ key: KEY }).success).toBe(true);
    expect(WidgetConfigQuerySchema.safeParse({ key: "sk_abcdEFGH1234" }).success).toBe(false);
  });

  it("config response never carries owner fields", () => {
    expect(WidgetConfigResponseSchema.safeParse({ config: DEFAULT_WIDGET_CONFIG }).success).toBe(
      true,
    );
    expect(
      WidgetConfigResponseSchema.safeParse({ config: DEFAULT_WIDGET_CONFIG, owner_id: "user_1" })
        .success,
    ).toBe(false);
    expect(
      WidgetConfigResponseSchema.safeParse({
        config: { ...DEFAULT_WIDGET_CONFIG, clerk_user_id: "u" },
      }).success,
    ).toBe(false);
  });

  it("chat accepts 1,000 chars and refuses 1,001", () => {
    expect(WidgetChatInputSchema.safeParse({ ...chat, message: "a".repeat(1000) }).success).toBe(
      true,
    );
    expect(WidgetChatInputSchema.safeParse({ ...chat, message: "a".repeat(1001) }).success).toBe(
      false,
    );
  });

  it("chat refuses an empty message, missing visitor or bad conversation id", () => {
    expect(WidgetChatInputSchema.safeParse({ ...chat, message: "   " }).success).toBe(false);
    expect(WidgetChatInputSchema.safeParse({ ...chat, visitorId: "" }).success).toBe(false);
    expect(WidgetChatInputSchema.safeParse({ ...chat, conversationId: "nope" }).success).toBe(
      false,
    );
    expect(WidgetChatInputSchema.safeParse({ ...chat, conversationId: UUID }).success).toBe(true);
  });

  it("chat response", () => {
    expect(
      WidgetChatResponseSchema.safeParse({ conversationId: UUID, reply: "Hello" }).success,
    ).toBe(true);
    expect(
      WidgetChatResponseSchema.safeParse({ conversationId: UUID, reply: "x", owner_id: "u" })
        .success,
    ).toBe(false);
  });
});

describe("project routes", () => {
  it("create/rename need a non-empty name", () => {
    expect(CreateProjectInputSchema.safeParse({ name: "Docs site" }).success).toBe(true);
    expect(CreateProjectInputSchema.safeParse({ name: "" }).success).toBe(false);
    expect(CreateProjectInputSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(CreateProjectInputSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
    expect(RenameProjectInputSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("list response", () => {
    const project = {
      id: UUID,
      name: "Docs",
      publicKey: KEY,
      messagesUsed: 0,
      periodStart: DATE,
      createdAt: DATE,
    };
    expect(ListProjectsResponseSchema.safeParse({ projects: [project] }).success).toBe(true);
    expect(
      ListProjectsResponseSchema.safeParse({ projects: [{ ...project, createdAt: "yesterday" }] })
        .success,
    ).toBe(false);
  });

  it("id params must be a uuid", () => {
    expect(IdParamsSchema.safeParse({ id: UUID }).success).toBe(true);
    expect(IdParamsSchema.safeParse({ id: "1" }).success).toBe(false);
  });
});

describe("knowledge routes", () => {
  it("paste needs a title and text", () => {
    expect(
      CreateKnowledgeTextInputSchema.safeParse({ title: "FAQ", content: "Q: A" }).success,
    ).toBe(true);
    expect(CreateKnowledgeTextInputSchema.safeParse({ title: "", content: "x" }).success).toBe(
      false,
    );
    expect(CreateKnowledgeTextInputSchema.safeParse({ title: "FAQ", content: "" }).success).toBe(
      false,
    );
  });

  it("upload-url accepts 10 MB and refuses more", () => {
    const ok = { fileName: "guide.pdf", size: MAX_KNOWLEDGE_FILE_BYTES };
    expect(CreateUploadUrlInputSchema.safeParse(ok).success).toBe(true);
    expect(
      CreateUploadUrlInputSchema.safeParse({ ...ok, size: MAX_KNOWLEDGE_FILE_BYTES + 1 }).success,
    ).toBe(false);
    expect(CreateUploadUrlInputSchema.safeParse({ ...ok, size: 0 }).success).toBe(false);
  });

  it("upload-url refuses other file types", () => {
    expect(CreateUploadUrlInputSchema.safeParse({ fileName: "x.docx", size: 10 }).success).toBe(
      false,
    );
    expect(CreateUploadUrlInputSchema.safeParse({ fileName: "notes.md", size: 10 }).success).toBe(
      true,
    );
  });

  it("finalize needs a source id", () => {
    expect(FinalizeKnowledgeInputSchema.safeParse({ sourceId: UUID }).success).toBe(true);
    expect(FinalizeKnowledgeInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("conversation routes", () => {
  it("list and thread responses", () => {
    expect(
      ListConversationsResponseSchema.safeParse({
        conversations: [
          {
            id: UUID,
            visitorId: "v",
            preview: "Hi",
            messageCount: 2,
            createdAt: DATE,
            lastMessageAt: DATE,
          },
        ],
      }).success,
    ).toBe(true);
    const thread = {
      conversation: { id: UUID, projectId: UUID, visitorId: "v", createdAt: DATE },
      messages: [{ id: UUID, role: "visitor", body: "Hi", createdAt: DATE }],
    };
    expect(ConversationThreadResponseSchema.safeParse(thread).success).toBe(true);
    expect(
      ConversationThreadResponseSchema.safeParse({
        ...thread,
        messages: [{ ...thread.messages[0], role: "admin" }],
      }).success,
    ).toBe(false);
  });
});

describe("ApiError", () => {
  it("accepts known codes only", () => {
    expect(
      ApiErrorSchema.safeParse({ error: { code: "plan_limit", message: "Upgrade" } }).success,
    ).toBe(true);
    expect(ApiErrorSchema.safeParse({ error: { code: "teapot", message: "x" } }).success).toBe(
      false,
    );
  });
});
