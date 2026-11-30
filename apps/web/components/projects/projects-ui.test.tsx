import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const { installSnippet } = await import("./install-snippet");
const { canConfirmDelete, DeleteDialogBody } = await import("./DeleteProject");
const { CreateProjectFormView } = await import("./CreateProject");
const { toFailure } = await import("./api");
const { createdLabel } = await import("./ProjectList");

const noop = () => {};
const KEY = "pk_Xjx9BcGBW6pFmUMzuCN6O7IMRk-EY_wV";

describe("installSnippet", () => {
  it("is the script tag with the app URL and the project's key", () => {
    expect(installSnippet("https://app.example.com", KEY)).toBe(
      `<script src="https://app.example.com/widget.js" data-key="${KEY}" async></script>`,
    );
  });

  it("doesn't double the slash when the URL ends with one", () => {
    expect(installSnippet("https://app.example.com/", KEY)).toContain(
      'src="https://app.example.com/widget.js"',
    );
  });
});

describe("delete dialog", () => {
  const NAME = "My Site";

  function deleteButton(typed: string): string {
    const html = renderToStaticMarkup(
      <DeleteDialogBody
        name={NAME}
        typed={typed}
        busy={false}
        error={null}
        onTypedChange={noop}
        onConfirm={noop}
        onCancel={noop}
      />,
    );
    const match = html.match(/<button type="submit"[^>]*>[^<]*<\/button>/);
    if (!match) throw new Error("no submit button");
    return match[0];
  }

  it.each([
    ["nothing typed", ""],
    ["a prefix", "My"],
    ["different case", "my site"],
    ["a trailing space", "My Site "],
  ])("keeps Delete disabled with %s", (_n, typed) => {
    expect(canConfirmDelete(typed, NAME)).toBe(false);
    expect(deleteButton(typed)).toContain('disabled=""');
  });

  it("enables Delete only when the exact name is typed", () => {
    expect(canConfirmDelete(NAME, NAME)).toBe(true);
    expect(deleteButton(NAME)).not.toContain('disabled=""');
  });

  it("warns that the widget, knowledge and conversations go too", () => {
    const html = renderToStaticMarkup(
      <DeleteDialogBody
        name={NAME}
        typed=""
        busy={false}
        error={null}
        onTypedChange={noop}
        onConfirm={noop}
        onCancel={noop}
      />,
    );
    expect(html).toMatch(/chat widget, its knowledge and all its conversations/);
  });

  it("renders a hostile project name as text", () => {
    const html = renderToStaticMarkup(
      <DeleteDialogBody
        name={'<img src=x onerror="alert(1)">'}
        typed=""
        busy={false}
        error={null}
        onTypedChange={noop}
        onConfirm={noop}
        onCancel={noop}
      />,
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});

describe("create form", () => {
  function render(status: number, body: unknown) {
    return renderToStaticMarkup(
      <CreateProjectFormView
        name="Second site"
        busy={false}
        error={toFailure(status, body)}
        onNameChange={noop}
        onSubmit={noop}
        onCancel={noop}
      />,
    );
  }

  it("shows the server's 402 plan_limit message with a Billing link", () => {
    const serverMessage = "Your free plan allows 1 project. Upgrade to add more.";
    const html = render(402, { error: { code: "plan_limit", message: serverMessage } });
    expect(html).toContain('role="alert"');
    expect(html).toContain(serverMessage);
    expect(html).toContain('href="/dashboard/billing"');
  });

  it("shows whatever limit the server states, not one decided on the client", () => {
    const html = render(402, {
      error: { code: "plan_limit", message: "Your pro plan allows 5 projects." },
    });
    expect(html).toContain("Your pro plan allows 5 projects.");
  });

  it("shows other errors without the Billing link", () => {
    const html = render(400, { error: { code: "validation_error", message: "Name is required" } });
    expect(html).toContain("Name is required");
    expect(html).not.toContain("/dashboard/billing");
  });

  it("falls back to a generic message for an unexpected body", () => {
    expect(render(500, "<html>")).toContain("Something went wrong. Try again.");
  });

  it("shows no alert without an error", () => {
    const html = renderToStaticMarkup(
      <CreateProjectFormView
        name=""
        busy={false}
        error={null}
        onNameChange={noop}
        onSubmit={noop}
        onCancel={noop}
      />,
    );
    expect(html).not.toContain('role="alert"');
  });
});

describe("createdLabel", () => {
  it("formats the created date in UTC", () => {
    expect(createdLabel("2026-11-30T23:59:00+00:00")).toBe("Created Nov 30, 2026");
  });
});
