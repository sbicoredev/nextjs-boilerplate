import "server-only";

import { randomUUID } from "node:crypto";

import sharp from "sharp";

import {
  deleteByPrefix,
  getObject,
  isStorageConfigured,
  putObject,
} from "./object-storage";

const AVATAR_SIZE = 256;
/** Caps decoding work, so a tiny file can't expand into gigabytes of pixels. */
const MAX_INPUT_PIXELS = 40_000_000;
const ALLOWED_FORMATS = new Set(["png", "jpeg", "webp"]);
const USER_ID = /^[\w-]+$/u;
const FILE_NAME = /^[\da-f-]{36}\.webp$/u;

const prefixFor = (userId: string) => `avatars/${userId}/`;

/**
 * Re-encodes an upload to a small square WebP. The type is read from the bytes,
 * not from what the browser claims, and re-encoding drops EXIF data (location)
 * and anything hidden in the original file. `null` if it isn't an allowed image.
 */
export async function normalizeAvatar(
  input: Uint8Array
): Promise<Uint8Array | null> {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });
    const { format } = await image.metadata();
    if (!(format && ALLOWED_FORMATS.has(format))) {
      return null;
    }
    return await image
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** Stores a normalized avatar and returns the path the app serves it from. */
export async function storeAvatar(userId: string, avatar: Uint8Array) {
  const file = `${randomUUID()}.webp`;
  await putObject(`${prefixFor(userId)}${file}`, avatar, "image/webp");
  return { file, url: `/api/avatars/${userId}/${file}` };
}

export async function readAvatar(userId: string, file: string) {
  if (
    !(isStorageConfigured() && USER_ID.test(userId) && FILE_NAME.test(file))
  ) {
    return null;
  }
  return await getObject(`${prefixFor(userId)}${file}`);
}

/** Removes a user's stored avatars, optionally keeping the current one. */
export async function deleteUserAvatars(userId: string, keepFile?: string) {
  if (!(isStorageConfigured() && USER_ID.test(userId))) {
    return;
  }
  const prefix = prefixFor(userId);
  await deleteByPrefix(prefix, keepFile && `${prefix}${keepFile}`);
}
