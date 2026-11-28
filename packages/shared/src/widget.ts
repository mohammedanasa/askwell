// Widget config (project.md §6.5, §6.8, §7 `widget_configs`).
import { z } from "zod";

export const WIDGET_POSITIONS = ["bottom-right", "bottom-left", "top-right", "top-left"] as const;
export const WidgetPositionSchema = z.enum(WIDGET_POSITIONS);
export type WidgetPosition = z.infer<typeof WidgetPositionSchema>;

export const WIDGET_ANIMATIONS = ["fade", "slide", "scale"] as const;
export const WidgetAnimationSchema = z.enum(WIDGET_ANIMATIONS);
export type WidgetAnimation = z.infer<typeof WidgetAnimationSchema>;

export const MAX_WIDGET_LABEL_CHARS = 40;
export const MAX_WIDGET_HEADER_CHARS = 60;

export const WidgetConfigSchema = z.strictObject({
  /** Hex color, `#RRGGBB`. */
  buttonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1a2b3c"),
  position: WidgetPositionSchema,
  label: z.string().trim().min(1).max(MAX_WIDGET_LABEL_CHARS),
  animation: WidgetAnimationSchema,
  headerText: z.string().trim().min(1).max(MAX_WIDGET_HEADER_CHARS),
  showBadge: z.boolean(),
});
export type WidgetConfig = z.infer<typeof WidgetConfigSchema>;

/** Defaults for a new project, and what Free plans always get. The DB migration uses the same values. */
export const DEFAULT_WIDGET_CONFIG = {
  buttonColor: "#000000",
  position: "bottom-right",
  label: "Chat with us",
  animation: "fade",
  headerText: "How can we help?",
  showBadge: true,
} as const satisfies WidgetConfig;
