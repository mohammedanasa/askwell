"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../Button";
import { GlassPanel } from "../GlassPanel";
import { callApi, type ApiFailure } from "./api";
import { FormError } from "./FormError";
import { inputClass } from "./styles";

/** Delete is enabled only when the typed text is exactly the project name. */
export function canConfirmDelete(typed: string, name: string): boolean {
  return typed === name;
}

type BodyProps = {
  name: string;
  typed: string;
  busy: boolean;
  error: ApiFailure | null;
  onTypedChange: (value: string) => void;
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
};

/** The dialog's contents, kept stateless so the disabled rule can be tested. */
export function DeleteDialogBody({
  name,
  typed,
  busy,
  error,
  onTypedChange,
  onConfirm,
  onCancel,
}: BodyProps) {
  const ready = canConfirmDelete(typed, name);
  return (
    <form onSubmit={onConfirm} className="flex flex-col gap-4">
      <h2 id="delete-project-title" className="text-lg font-semibold">
        Delete this project?
      </h2>
      <p className="text-sm text-muted">
        This deletes the project, its chat widget, its knowledge and all its conversations. Sites
        using its install snippet stop showing the widget. This can&apos;t be undone.
      </p>
      <label htmlFor="delete-project-confirm" className="text-sm">
        Type <strong className="font-semibold break-all text-fg">{name}</strong> to confirm.
      </label>
      <input
        id="delete-project-confirm"
        value={typed}
        onChange={(e) => onTypedChange(e.target.value)}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className={inputClass}
      />
      <FormError error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready || busy}>
          {busy ? "Deleting…" : "Delete project"}
        </Button>
      </div>
    </form>
  );
}

/** The "Danger zone": delete the project after typing its name (product owner's decision). */
export function DeleteProject({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);

  function open() {
    setTyped("");
    setError(null);
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canConfirmDelete(typed, name)) return;
    setBusy(true);
    setError(null);
    const result = await callApi("DELETE", `/api/projects/${id}`);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <section aria-labelledby="danger-zone-title" className="mt-10">
      <GlassPanel className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="danger-zone-title" className="font-semibold">
            Danger zone
          </h2>
          <p className="mt-1 text-sm text-muted">
            Delete this project with its widget, knowledge and conversations.
          </p>
        </div>
        <Button variant="secondary" onClick={open} className="shrink-0">
          Delete project
        </Button>
      </GlassPanel>

      <dialog
        ref={dialog}
        aria-labelledby="delete-project-title"
        onClose={() => setTyped("")}
        className="glass m-auto w-[calc(100%-2rem)] max-w-md rounded-panel bg-surface p-6 text-fg backdrop:bg-glow backdrop:backdrop-blur-sm"
      >
        <DeleteDialogBody
          name={name}
          typed={typed}
          busy={busy}
          error={error}
          onTypedChange={setTyped}
          onConfirm={confirm}
          onCancel={close}
        />
      </dialog>
    </section>
  );
}
