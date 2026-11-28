/** Max size of dist/widget.js in bytes (project.md §3: under 5 kb). */
export const MAX_WIDGET_BYTES = 5 * 1024;

export function checkSize(bytes: number, max = MAX_WIDGET_BYTES): { ok: boolean; message: string } {
  const ok = bytes <= max;
  return {
    ok,
    message: `widget.js is ${bytes} bytes (limit ${max})${ok ? "" : " — too big"}`,
  };
}
