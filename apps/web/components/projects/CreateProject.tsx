"use client";

import { CreateProjectResponseSchema, MAX_NAME_CHARS, type Project } from "@askwell/shared";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../Button";
import { callApi, type ApiFailure } from "./api";
import { FormError } from "./FormError";
import { dialogClass, inputClass } from "./styles";

type FormProps = {
  name: string;
  busy: boolean;
  error: ApiFailure | null;
  onNameChange: (name: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
};

/** The create form's markup, kept stateless so it can be tested. */
export function CreateProjectFormView({
  name,
  busy,
  error,
  onNameChange,
  onSubmit,
  onCancel,
}: FormProps) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <h2 id="create-project-title" className="text-lg font-semibold">
        New project
      </h2>
      <label htmlFor="new-project-name" className="text-sm font-medium">
        Project name
      </label>
      <input
        id="new-project-name"
        name="name"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        maxLength={MAX_NAME_CHARS}
        required
        autoFocus
        autoComplete="off"
        placeholder="My website"
        className={inputClass}
      />
      <FormError error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || name.trim() === ""}>
          {busy ? "Creating…" : "Create project"}
        </Button>
      </div>
    </form>
  );
}

type Props = {
  variant?: "primary" | "secondary";
  /** Called with the project the server created, or null if the reply couldn't be read. */
  onCreated: (project: Project | null) => void;
};

/**
 * "Create project": a button that opens a dialog and POSTs /api/projects. The
 * form lives in a dialog so opening it never moves the page around it.
 */
export function CreateProject({ variant = "primary", onCreated }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);

  function reset() {
    setName("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await callApi("POST", "/api/projects", { name: name.trim() });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    dialog.current?.close();
    reset();
    const parsed = CreateProjectResponseSchema.safeParse(result.data);
    onCreated(parsed.success ? parsed.data.project : null);
  }

  return (
    <>
      <Button variant={variant} onClick={() => dialog.current?.showModal()}>
        Create project
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="create-project-title"
        onClose={reset}
        onCancel={(e) => {
          // Escape mustn't hide a request that's still running.
          if (busy) e.preventDefault();
        }}
        className={dialogClass}
      >
        <CreateProjectFormView
          name={name}
          busy={busy}
          error={error}
          onNameChange={setName}
          onSubmit={submit}
          onCancel={() => dialog.current?.close()}
        />
      </dialog>
    </>
  );
}
