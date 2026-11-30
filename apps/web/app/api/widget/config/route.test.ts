import { DEFAULT_WIDGET_CONFIG } from "@askwell/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A mocked service client: from("projects").select(…).eq(…).maybeSingle()
// resolves to `result`, and every call is recorded.
type Result = { data: unknown; error: unknown };
let result: Result = { data: null, error: null };
const maybeSingle = vi.fn(async () => result);
const eq = vi.fn(() => ({ maybeSingle }));
const select = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ select }));
vi.mock("../../../../lib/supabase/service", () => ({ createServiceClient: () => ({ from }) }));

const { GET, OPTIONS } = await import("./route");

const KEY = "pk_test_abcdef123456";
const STORED = {
  button_color: "#1a2b3c",
  position: "top-left",
  label: "Ask us",
  animation: "slide",
  header_text: "Hi there",
  show_badge: false,
};

function get(query: string): Promise<Response> {
  return GET(new Request(`https://app.test/api/widget/config${query}`));
}

function project(plan: string | null) {
  return { widget_configs: STORED, accounts: plan === null ? null : { plan } };
}

// Keys that must never reach a visitor (task done-when 4).
const FORBIDDEN = ["owner_id", "clerk_user_id", "project_id", "projectId", "plan", "id"];

function expectNoLeak(body: unknown) {
  const text = JSON.stringify(body);
  for (const key of FORBIDDEN) expect(text).not.toContain(`"${key}"`);
}

beforeEach(() => {
  result = { data: null, error: null };
  for (const fn of [from, select, eq, maybeSingle]) fn.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/widget/config", () => {
  it.each([
    ["missing key", ""],
    ["malformed key", "?key=bad"],
    ["key without the pk_ prefix", "?key=sk_test_abcdef123456"],
  ])("returns 400 validation_error for a %s, without a DB call", async (_name, query) => {
    const res = await get(query);
    expect(res.status).toBe(400);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await res.json()).toEqual({
      error: { code: "validation_error", message: expect.any(String) },
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("returns 404 not_found for an unknown key", async () => {
    const res = await get("?key=pk_doesnotexist123");
    expect(res.status).toBe(404);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await res.json()).toEqual({ error: { code: "not_found", message: expect.any(String) } });
  });

  it("looks the project up by public_key only", async () => {
    result = { data: project("free"), error: null };
    await get(`?key=${KEY}`);
    expect(from).toHaveBeenCalledWith("projects");
    expect(eq).toHaveBeenCalledTimes(1);
    expect(eq).toHaveBeenCalledWith("public_key", KEY);
  });

  it("returns 200 with the defaults and badge for a Free owner", async () => {
    result = { data: project("free"), error: null };
    const res = await get(`?key=${KEY}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(body).toEqual({ config: { ...DEFAULT_WIDGET_CONFIG, showBadge: true } });
    expectNoLeak(body);
  });

  it("returns 200 with the stored config for a Pro owner", async () => {
    result = { data: project("pro"), error: null };
    const res = await get(`?key=${KEY}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const body = await res.json();
    expect(body).toEqual({
      config: {
        buttonColor: "#1a2b3c",
        position: "top-left",
        label: "Ask us",
        animation: "slide",
        headerText: "Hi there",
        showBadge: false,
      },
    });
    expect(Object.keys(body)).toEqual(["config"]);
    expectNoLeak(body);
  });

  it("treats a missing account or unknown plan as Free", async () => {
    for (const plan of [null, "enterprise"]) {
      result = { data: project(plan), error: null };
      const body = await (await get(`?key=${KEY}`)).json();
      expect(body).toEqual({ config: { ...DEFAULT_WIDGET_CONFIG, showBadge: true } });
    }
  });

  it("drops extra columns the query might return", async () => {
    result = {
      data: {
        ...project("pro"),
        id: "11111111-1111-1111-1111-111111111111",
        owner_id: "user_owner",
        widget_configs: { ...STORED, project_id: "11111111-1111-1111-1111-111111111111" },
      },
      error: null,
    };
    const res = await get(`?key=${KEY}`);
    expect(res.status).toBe(200);
    expectNoLeak(await res.json());
  });

  it("returns 500 internal with CORS when the database fails, without leaking the error", async () => {
    result = {
      data: null,
      error: { message: "relation secret_table does not exist", code: "42P01" },
    };
    const res = await get(`?key=${KEY}`);
    expect(res.status).toBe(500);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const body = await res.json();
    expect(body).toEqual({ error: { code: "internal", message: expect.any(String) } });
    expect(JSON.stringify(body)).not.toContain("secret_table");
  });

  it("never allows credentials", async () => {
    result = { data: project("free"), error: null };
    const res = await get(`?key=${KEY}`);
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });
});

describe("OPTIONS /api/widget/config", () => {
  it("answers the preflight for any origin, without credentials", () => {
    const res = OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("GET");
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });
});
