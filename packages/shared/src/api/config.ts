// PATCH /api/projects/:id/config (Pro only; Free → 402 payment_required).
import { z } from "zod";
import { WidgetConfigSchema } from "../widget";

export const UpdateWidgetConfigInputSchema = WidgetConfigSchema.partial().refine(
  (input) => Object.keys(input).length > 0,
  "Change at least one field",
);
export type UpdateWidgetConfigInput = z.infer<typeof UpdateWidgetConfigInputSchema>;

/** The full saved config. */
export const UpdateWidgetConfigResponseSchema = z.object({ config: WidgetConfigSchema });
export type UpdateWidgetConfigResponse = z.infer<typeof UpdateWidgetConfigResponseSchema>;
