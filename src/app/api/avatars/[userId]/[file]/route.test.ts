// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  readAvatar: vi.fn(),
}));

vi.mock("~/server/auth/get-current-session", () => mocks);
vi.mock("~/server/storage/avatars", () => mocks);

const get = () =>
  GET(new Request("http://localhost:3000"), {
    params: Promise.resolve({ userId: "u1", file: "f.webp" }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentSession.mockResolvedValue({ sessionId: "s1" });
});

describe("GET /api/avatars/[userId]/[file]", () => {
  it("rejects anonymous requests before touching storage", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
    expect(mocks.readAvatar).not.toHaveBeenCalled();
  });

  it("answers 404 for a missing image", async () => {
    mocks.readAvatar.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
  });

  it("serves the image as privately cacheable WebP", async () => {
    mocks.readAvatar.mockResolvedValue(new Uint8Array([1, 2]));
    const response = await get();
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toContain("private");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2])
    );
  });
});
