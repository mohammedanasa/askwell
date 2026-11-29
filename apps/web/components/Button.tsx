import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary";

type LinkProps = ComponentPropsWithoutRef<typeof Link> & { variant?: Variant };
type NativeProps = ComponentPropsWithoutRef<"button"> & { variant?: Variant; href?: undefined };

const base =
  "inline-flex min-h-11 items-center justify-center rounded-control px-5 text-sm font-medium " +
  "motion-safe:transition disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-fg shadow-control hover:opacity-85",
  secondary: "glass text-fg hover:bg-glow",
};

/** Renders a link when `href` is set, otherwise a button. */
export function Button(props: LinkProps | NativeProps) {
  if (props.href !== undefined) {
    const { variant = "primary", className, ...rest } = props;
    return <Link className={cx(base, variants[variant], className)} {...rest} />;
  }
  const { variant = "primary", className, type = "button", ...rest } = props;
  return <button type={type} className={cx(base, variants[variant], className)} {...rest} />;
}
