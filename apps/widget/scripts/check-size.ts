import { statSync } from "node:fs";
import { checkSize } from "./size.ts";

const { size } = statSync("dist/widget.js");
const { ok, message } = checkSize(size);
if (!ok) {
  console.error(message);
  process.exit(1);
}
console.log(message);
