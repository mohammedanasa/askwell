// @vitest-environment happy-dom
// The whole delete flow: open the dialog, type the name, submit.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const { DeleteProject } = await import("./DeleteProject");

const ID = "0b5a7c1e-3f4d-4e6a-9b8c-2d1e0f9a8b7c";
const NAME = "My Site";
const fetchMock = vi.fn<typeof fetch>();

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  push.mockClear();
  refresh.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<DeleteProject id={ID} name={NAME} />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const dialog = () => container.querySelector("dialog")!;
const submit = () => dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!;

async function openAndType(value: string) {
  const opener = [...container.querySelectorAll("button")].find(
    (b) => b.textContent === "Delete project" && !dialog().contains(b),
  )!;
  await act(async () => opener.click());
  const input = dialog().querySelector("input")!;
  // Set through the native setter so React sees the change.
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function submitForm() {
  await act(async () => {
    dialog()
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

describe("DeleteProject", () => {
  it("opens the dialog and enables Delete only for the exact name", async () => {
    expect(dialog().open).toBe(false);
    await openAndType("My");
    expect(dialog().open).toBe(true);
    expect(submit().disabled).toBe(true);
  });

  it("sends nothing if the form is submitted with the wrong name", async () => {
    await openAndType("my site");
    await submitForm();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends DELETE and returns to the dashboard on success", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: ID }));
    await openAndType(NAME);
    expect(submit().disabled).toBe(false);
    await act(async () => submit().click());
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`/api/projects/${ID}`, {
      method: "DELETE",
      headers: undefined,
      body: undefined,
    });
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  it("shows the server's error and stays on the page when it fails", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: "not_found", message: "Project not found" } },
        { status: 404 },
      ),
    );
    await openAndType(NAME);
    await submitForm();
    expect(dialog().querySelector('[role="alert"]')?.textContent).toContain("Project not found");
    expect(push).not.toHaveBeenCalled();
    expect(submit().disabled).toBe(false);
  });

  it("clears the typed name when cancelled and reopened", async () => {
    await openAndType(NAME);
    const cancel = [...dialog().querySelectorAll("button")].find(
      (b) => b.textContent === "Cancel",
    )!;
    await act(async () => cancel.click());
    expect(dialog().open).toBe(false);
    const opener = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Delete project" && !dialog().contains(b),
    )!;
    await act(async () => opener.click());
    expect(dialog().querySelector("input")!.value).toBe("");
    expect(submit().disabled).toBe(true);
  });
});
