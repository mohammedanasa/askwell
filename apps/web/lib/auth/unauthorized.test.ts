import { describe, expect, it } from "vitest";
import { ApiErrorSchema } from "@askwell/shared";
import { unauthorizedResponse } from "./unauthorized";

describe("unauthorizedResponse", () => {
  it("is a 401 with the shared ApiError shape", async () => {
    const res = unauthorizedResponse();
    expect(res.status).toBe(401);
    const body = ApiErrorSchema.parse(await res.json());
    expect(body.error.code).toBe("unauthorized");
  });
});
