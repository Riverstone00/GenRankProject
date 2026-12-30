import { beforeEach, expect, test, vi } from "vitest";
import { GET, POST } from "../app/api/me/profile/route";
import { requirePlayer } from "../lib/player";

const mocks = vi.hoisted(() => ({
  user: vi.fn(), read: vi.fn(), insert: vi.fn(), eq: vi.fn(),
}));
vi.mock("../lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mocks.user },
    from: () => ({ select: () => ({ eq: mocks.eq }) }),
  }),
}));
vi.mock("../lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ insert: mocks.insert }) }),
}));

const google = { id: "verified", app_metadata: { provider: "google" }, identities: [{ provider: "google" }] };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ data: { user: google }, error: null });
  mocks.eq.mockReturnValue({ maybeSingle: mocks.read });
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.insert.mockResolvedValue({ error: null });
});
function post(body: unknown, origin = "https://game.test") {
  return POST(new Request("https://game.test/api/me/profile", {
    method: "POST", headers: { host: "game.test", origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  }));
}
test("expired sessions and unverified providers cannot write", async () => {
  mocks.user.mockResolvedValueOnce({ data: { user: null }, error: { status: 401 } });
  expect((await post({ nickname: "가" })).status).toBe(401);
  mocks.user.mockResolvedValueOnce({ data: { user: { ...google, identities: [] } } });
  expect((await post({ nickname: "가" })).status).toBe(403);
  expect(mocks.insert).not.toHaveBeenCalled();
});
test("only verified identity is used, normalize Korean and trim", async () => {
  expect((await post({ nickname: " 가 " })).status).toBe(201);
  expect(mocks.insert).toHaveBeenCalledWith({ id: "verified", nickname: "가" });
  expect(mocks.eq).toHaveBeenCalledWith("id", "verified");
});
test("reject invalid, forged and cross-origin requests", async () => {
  for (const body of [null, {}, { nickname: "  " }, { nickname: "가".repeat(25) },
    { nickname: "a\u200b" }, { nickname: "가", id: "other" }]) {
    expect((await post(body)).status).toBe(400);
  }
  expect((await post({ nickname: "가" }, "https://other.test")).status).toBe(403);
  expect(mocks.insert).not.toHaveBeenCalled();
});
test("official participation requires registered nickname, no ID in response", async () => {
  expect((await requirePlayer() as Response).status).toBe(403);
  mocks.read.mockResolvedValue({ data: { nickname: "가" } });
  expect(await requirePlayer()).toEqual({ id: "verified", nickname: "가" });
  expect(await (await GET()).json()).toEqual({ nickname: "가" });
  expect((await post({ nickname: "가" })).status).toBe(200);
  expect((await post({ nickname: "나" })).status).toBe(409);
  expect(mocks.insert).not.toHaveBeenCalled();
});
test("database uniqueness conflict and transient auth errors", async () => {
  mocks.insert.mockResolvedValue({ error: { code: "23505" } });
  expect((await post({ nickname: "가" })).status).toBe(409);
  mocks.user.mockResolvedValue({ data: { user: null }, error: { status: 503 } });
  expect((await GET()).status).toBe(503);
});
