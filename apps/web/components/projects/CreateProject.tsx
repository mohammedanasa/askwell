"use client";

import { MAX_NAME_CHARS } from "@askwell/shared";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "../Button";
import { callApi, type ApiFailure } from "./api";
import { FormError } from "./FormError";
import { inputClass } from "./styles";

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
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-3 text-left">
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
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || name.trim() === ""}>
          {busy ? "Creating…" : "Create project"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** "Create project": a button that opens a small form and POSTs /api/projects. */
export function CreateProject({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);

  function close() {
    setOpen(false);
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
    close();
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant={variant} onClick={() => setOpen(true)}>
        Create project
      </Button>
    );
  }
  return (
    <CreateProjectFormView
      name={name}
      busy={busy}
      error={error}
      onNameChange={setName}
      onSubmit={submit}
      onCancel={close}
    />
  );
}
