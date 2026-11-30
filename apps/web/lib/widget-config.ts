import type { Tables } from "@askwell/db";
import {
  DEFAULT_WIDGET_CONFIG,
  PLAN_LIMITS,
  WidgetConfigSchema,
  type Plan,
  type WidgetConfig,
} from "@askwell/shared";

/** The `widget_configs` columns the widget needs (no `project_id`). */
export type WidgetConfigRow = Omit<Tables<"widget_configs">, "project_id">;

/** The columns to select for `widgetConfigFromRow`. */
export const WIDGET_CONFIG_COLUMNS =
  "button_color, position, label, animation, header_text, show_badge";

/**
 * Maps a `widget_configs` row (snake_case) to `WidgetConfig` (camelCase).
 * Throws if the stored values don't match the contract (the DB checks should
 * make that impossible).
 */
export function widgetConfigFromRow(row: WidgetConfigRow): WidgetConfig {
  return WidgetConfigSchema.parse({
    buttonColor: row.button_color,
    position: row.position,
    label: row.label,
    animation: row.animation,
    headerText: row.header_text,
    showBadge: row.show_badge,
  });
}

/**
 * Applies the owner's plan to the stored config (project.md §5, §6.8). Plans
 * that may customize get the stored config. Free, or a missing account
 * (`null`), gets the defaults with the badge shown, whatever is stored.
 */
export function applyPlan(plan: Plan | null, stored: WidgetConfig): WidgetConfig {
  if (plan !== null && PLAN_LIMITS[plan].customize) return { ...stored };
  return { ...DEFAULT_WIDGET_CONFIG, showBadge: true };
}
