// @vitest-environment happy-dom
// Regression for P2P-T07: the screen must change as soon as the server answers,
// even while router.refresh() hasn't delivered a new render yet. `refresh` here
// does nothing, and the server props stay as they were.
import type { Project } from "@askwell/shared";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

const { ProjectsView } = await import("./ProjectsView");
const { RenameProject } = await import("./RenameProject");

const project = (id: string, name: string): Project => ({
  id,
  name,
  publicKey: "pk_abcdefghijklmnopqrstuvwxyz012345",
  messagesUsed: 0,
  periodStart: "2026-11-01T00:00:00+00:00",
  createdAt: "2026-11-30T12:00:00+00:00",
});
const OLD = project("0b5a7c1e-3f4d-4e6a-9b8c-2d1e0f9a8b7c", "Old site");
const NEW = project("1c6b8d2f-4a5e-4f7b-8c9d-3e2f1a0b9c8d", "New site");

const fetchMock = vi.fn<typeof fetch>();
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  refresh.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = (node: ReactNode) => act(async () => root.render(node));
const button = (text: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent === text)!;
const cards = () =>
  [...container.querySelectorAll("li a span:first-child")].map((e) => e.textContent);
const dialog = () => container.querySelector("dialog")!;

async function type(value: string) {
  const input = container.querySelector("input")!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const submit = () =>
  act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

async function create(name: string) {
  await act(async () => button("Create project").click());
  await type(name);
  await submit();
}

describe("creating a project", () => {
  beforeEach(() => {
    fetchMock.mockResolvedValue(Response.json({ project: NEW }, { status: 201 }));
  });

  it("shows it at once from the empty state, and refreshes", async () => {
    await render(<ProjectsView projects={[]} />);
    await create("New site");
    expect(cards()).toEqual(["New site"]);
    expect(container.textContent).not.toContain("No projects yet");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("shows it at once above the projects already listed", async () => {
    await render(<ProjectsView projects={[OLD]} />);
    await create("New site");
    expect(cards()).toEqual(["New site", "Old site"]);
    expect(dialog().open).toBe(false);
  });

  it("lists it once when the server's list catches up, and drops it when deleted", async () => {
    await render(<ProjectsView projects={[OLD]} />);
    await create("New site");
    await render(<ProjectsView projects={[NEW, OLD]} />);
    expect(cards()).toEqual(["New site", "Old site"]);
    await render(<ProjectsView projects={[OLD]} />);
    expect(cards()).toEqual(["Old site"]);
  });

  it("adds nothing and keeps the dialog open when the server refuses", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: "plan_limit", message: "Limit." } }, { status: 402 }),
    );
    await render(<ProjectsView projects={[OLD]} />);
    await create("New site");
    expect(cards()).toEqual(["Old site"]);
    expect(dialog().open).toBe(true);
    expect(dialog().textContent).toContain("Limit.");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("opens the form in a modal dialog, outside the page layout", async () => {
    await render(<ProjectsView projects={[OLD]} />);
    expect(dialog().open).toBe(false);
    await act(async () => button("Create project").click());
    expect(dialog().open).toBe(true);
    expect(container.querySelectorAll("form")).toHaveLength(1);
    expect(dialog().querySelector("form")).not.toBeNull();
  });
});

describe("renaming a project", () => {
  it("shows the saved name before the refresh arrives", async () => {
    fetchMock.mockResolvedValue(Response.json({ project: { ...OLD, name: "Renamed" } }));
    await render(<RenameProject id={OLD.id} name={OLD.name} />);
    await act(async () => button("Rename").click());
    await type("Renamed");
    await submit();
    expect(container.querySelector("h1")?.textContent).toBe("Renamed");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
