// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { removeAvatar, uploadAvatar } from "./avatar-service";

const mocks = vi.hoisted(() => ({
  updateUser: vi.fn(),
  normalizeAvatar: vi.fn(),
  storeAvatar: vi.fn(),
  deleteUserAvatars: vi.fn(),
  isStorageConfigured: vi.fn(),
  reportError: vi.fn(),
}));

vi.mock("~/server/auth/better-auth", () => ({
  auth: {
    $context: Promise.resolve({
      internalAdapter: { updateUser: mocks.updateUser },
    }),
  },
}));
vi.mock("~/server/storage/avatars", () => mocks);
vi.mock("~/server/storage/object-storage", () => mocks);
vi.mock("~/lib/error-reporter", () => mocks);

const file = new File([new Uint8Array([1])], "a.png");

beforeEach(() => {
  vi.resetAllMocks();
  mocks.isStorageConfigured.mockReturnValue(true);
  mocks.normalizeAvatar.mockResolvedValue(new Uint8Array([2]));
  mocks.storeAvatar.mockResolvedValue({ file: "new.webp", url: "/new" });
  mocks.deleteUserAvatars.mockResolvedValue(undefined);
});

describe("avatar service", () => {
  it("stores the image, points the user at it, then drops older files", async () => {
    await uploadAvatar("u1", file);
    expect(mocks.updateUser).toHaveBeenCalledWith("u1", { image: "/new" });
    expect(mocks.deleteUserAvatars).toHaveBeenCalledWith("u1", "new.webp");
  });

  it("refuses uploads when storage isn't configured", async () => {
    mocks.isStorageConfigured.mockReturnValue(false);
    await expect(uploadAvatar("u1", file)).rejects.toThrow("not enabled");
    expect(mocks.storeAvatar).not.toHaveBeenCalled();
  });

  it("refuses a file that isn't an allowed image", async () => {
    mocks.normalizeAvatar.mockResolvedValue(null);
    await expect(uploadAvatar("u1", file)).rejects.toThrow("PNG, JPEG or WebP");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("removes the image even if deleting the old files fails", async () => {
    mocks.deleteUserAvatars.mockRejectedValue(new Error("backend down"));
    await expect(removeAvatar("u1")).resolves.toBeUndefined();
    expect(mocks.updateUser).toHaveBeenCalledWith("u1", { image: null });
    expect(mocks.reportError).toHaveBeenCalled();
  });
});
