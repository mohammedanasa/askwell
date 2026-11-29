"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";
import { observeReveal } from "./observe-reveal";

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => (ref.current ? observeReveal(ref.current) : undefined), []);
  return ref;
}

export function ScrollReveal(props: ComponentPropsWithoutRef<"div">) {
  const ref = useReveal<HTMLDivElement>();
  return <div ref={ref} {...props} />;
}
