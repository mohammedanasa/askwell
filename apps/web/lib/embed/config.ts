import { WidgetConfigResponseSchema, type WidgetConfig } from "@askwell/shared";
import { WIDGET_CONFIG_PATH, WIDGET_EMBED_PARAMS } from "@askwell/shared/widget-protocol";

/** The plan-applied config for `key` from the same-origin route, or null on any failure. */
export async function fetchWidgetConfig(
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<WidgetConfig | null> {
  try {
    const query = new URLSearchParams({ [WIDGET_EMBED_PARAMS.key]: key });
    const res = await fetchImpl(`${WIDGET_CONFIG_PATH}?${query}`, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = WidgetConfigResponseSchema.safeParse(await res.json());
    return parsed.success ? parsed.data.config : null;
  } catch {
    return null;
  }
}
