// @vitest-environment node
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteUserAvatars,
  normalizeAvatar,
  readAvatar,
  storeAvatar,
} from "./avatars";

const storage = vi.hoisted(() => ({
  isStorageConfigured: vi.fn(),
  putObject: vi.fn(),
  getObject: vi.fn(),
  deleteByPrefix: vi.fn(),
}));

vi.mock("./object-storage", () => storage);

const image = () =>
  sharp({
    create: { width: 600, height: 400, channels: 3, background: "#c33" },
  });

beforeEach(() => {
  vi.resetAllMocks();
  storage.isStorageConfigured.mockReturnValue(true);
});

describe("normalizeAvatar", () => {
  it.each(["png", "jpeg", "webp"] as const)(
    "turns a %s into a 256px WebP without metadata",
    async (format) => {
      const input = await image()
        .withMetadata({ exif: { IFD0: { Copyright: "secret" } } })
        .toFormat(format)
        .toBuffer();
      const output = await normalizeAvatar(input);
      const meta = await sharp(output as Uint8Array).metadata();
      expect([meta.format, meta.width, meta.height, meta.exif]).toEqual([
        "webp",
        256,
        256,
        undefined,
      ]);
    }
  );

  it("rejects image formats that aren't allowed", async () => {
    expect(await normalizeAvatar(await image().gif().toBuffer())).toBeNull();
    expect(
      await normalizeAvatar(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1"/>')
      )
    ).toBeNull();
  });

  it("rejects bytes that aren't an image", async () => {
    expect(await normalizeAvatar(Buffer.from("hello"))).toBeNull();
  });
});

describe("avatar storage keys", () => {
  const file = "0b6f2c1e-1111-4222-8333-944445555666.webp";

  it("stores under the user's prefix and returns the app URL", async () => {
    const stored = await storeAvatar("u1", new Uint8Array([1]));
    expect(stored.url).toBe(`/api/avatars/u1/${stored.file}`);
    expect(storage.putObject).toHaveBeenCalledWith(
      `avatars/u1/${stored.file}`,
      expect.anything(),
      "image/webp"
    );
  });

  it("reads a well-formed key", async () => {
    storage.getObject.mockResolvedValue(new Uint8Array([1]));
    expect(await readAvatar("u1", file)).toEqual(new Uint8Array([1]));
    expect(storage.getObject).toHaveBeenCalledWith(`avatars/u1/${file}`);
  });

  it.each([
    ["..", file],
    ["u1/../u2", file],
    ["u1", "../secret"],
    ["u1", "avatar.png"],
  ])("never looks up %s / %s", async (userId, name) => {
    expect(await readAvatar(userId, name)).toBeNull();
    expect(storage.getObject).not.toHaveBeenCalled();
  });

  it("deletes all of a user's avatars, or all but one", async () => {
    await deleteUserAvatars("u1");
    expect(storage.deleteByPrefix).toHaveBeenLastCalledWith(
      "avatars/u1/",
      undefined
    );
    await deleteUserAvatars("u1", file);
    expect(storage.deleteByPrefix).toHaveBeenLastCalledWith(
      "avatars/u1/",
      `avatars/u1/${file}`
    );
  });

  it("does nothing without storage", async () => {
    storage.isStorageConfigured.mockReturnValue(false);
    await deleteUserAvatars("u1");
    expect(await readAvatar("u1", file)).toBeNull();
    expect(storage.deleteByPrefix).not.toHaveBeenCalled();
    expect(storage.getObject).not.toHaveBeenCalled();
  });
});
