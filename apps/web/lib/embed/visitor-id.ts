import { WIDGET_VISITOR_ID_STORAGE_KEY } from "@askwell/shared/widget-protocol";

let memoryId: string | undefined;

/**
 * The visitor's random ID (project.md §6.5), kept in the iframe's
 * localStorage so it survives visits. If storage is blocked or throws
 * (privacy mode, third-party storage partitioning), it lives in memory for
 * this page load instead.
 */
export function getVisitorId(
  storage: () => Storage = () => window.localStorage,
  newId: () => string = () => crypto.randomUUID(),
): string {
  let id: string | undefined;
  try {
    const store = storage();
    const saved = store.getItem(WIDGET_VISITOR_ID_STORAGE_KEY);
    if (saved) return saved;
    id = newId();
    store.setItem(WIDGET_VISITOR_ID_STORAGE_KEY, id);
    return id;
  } catch {
    memoryId ??= id ?? newId();
    return memoryId;
  }
}

/** Test-only: forget the in-memory fallback. */
export function resetMemoryVisitorId(): void {
  memoryId = undefined;
}
