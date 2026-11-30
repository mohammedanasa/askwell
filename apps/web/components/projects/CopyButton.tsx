"use client";

import { useEffect, useState } from "react";
import { Button } from "../Button";

/** Copies `text`: the clipboard API, or a hidden textarea + execCommand where it's unavailable. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Blocked (permissions, insecure context): try the fallback.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

type State = "idle" | "copied" | "failed";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<State>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <Button
      onClick={async () => setState((await copyText(text)) ? "copied" : "failed")}
      aria-live="polite"
      className="shrink-0"
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Select and copy it" : "Copy"}
    </Button>
  );
}
