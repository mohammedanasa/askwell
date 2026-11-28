import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

export function GlassPanel({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cx("glass rounded-panel", className)} {...props} />;
}
