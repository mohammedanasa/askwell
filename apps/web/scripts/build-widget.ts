// Builds the widget loader (apps/widget) and copies it to public/widget.js,
// so the app serves it at /widget.js. Runs before `next build` and `next dev`.
// public/widget.js is generated: it's gitignored, never edit it.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const widget = join(web, "..", "widget");

// The widget's own build and size check (fails over 5 kb).
for (const script of ["scripts/build.ts", "scripts/check-size.ts"]) {
  execFileSync(process.execPath, [script], { cwd: widget, stdio: "inherit" });
}

mkdirSync(join(web, "public"), { recursive: true });
copyFileSync(join(widget, "dist", "widget.js"), join(web, "public", "widget.js"));
console.log("Copied widget.js to apps/web/public/widget.js");
