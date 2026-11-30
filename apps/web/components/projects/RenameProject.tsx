"use client";

import { MAX_NAME_CHARS } from "@askwell/shared";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "../Button";
import { callApi, type ApiFailure } from "./api";
import { FormError } from "./FormError";
import { inputClass } from "./styles";

/** The project name as the page heading, with inline rename (PATCH). */
export function RenameProject({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);

  function cancel() {
    setEditing(false);
    setDraft(name);
    setError(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = draft.trim();
    if (next === name) return cancel();
    setBusy(true);
    setError(null);
    const result = await callApi("PATCH", `/api/projects/${id}`, { name: next });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  if (!editing) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight">{name}</h1>
        <Button
          variant="secondary"
          className="min-h-9 px-3"
          onClick={() => {
            setDraft(name);
            setEditing(true);
          }}
        >
          Rename
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="flex w-full max-w-md flex-col gap-2">
      <label htmlFor="rename-project" className="sr-only">
        Project name
      </label>
      <input
        id="rename-project"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel();
        }}
        maxLength={MAX_NAME_CHARS}
        required
        autoFocus
        autoComplete="off"
        className={inputClass}
      />
      <FormError error={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || draft.trim() === ""}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="secondary" onClick={cancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
