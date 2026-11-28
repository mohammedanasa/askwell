import { build } from "esbuild";

await build({
  entryPoints: ["src/widget.ts"],
  outfile: "dist/widget.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2018",
  legalComments: "none",
});
