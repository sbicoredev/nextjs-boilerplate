import "server-only";

import { reportError } from "~/lib/error-reporter";
import { ActionError } from "~/server/actions/action-error";
import { auth } from "~/server/auth/better-auth";
import {
  deleteUserAvatars,
  normalizeAvatar,
  storeAvatar,
} from "~/server/storage/avatars";
import { isStorageConfigured } from "~/server/storage/object-storage";

// Written through the adapter because the public update-user API doesn't accept
// an image: only this service and OAuth sign-in may set one.
async function setUserImage(userId: string, image: string | null) {
  const { internalAdapter } = await auth.$context;
  await internalAdapter.updateUser(userId, { image });
}

/** Best effort: a leftover file must not fail a change that already happened. */
async function cleanUp(userId: string, keepFile?: string) {
  await deleteUserAvatars(userId, keepFile).catch((error) => {
    reportError(error, { scope: "avatar-cleanup" });
  });
}

export async function uploadAvatar(userId: string, file: File) {
  if (!isStorageConfigured()) {
    throw new ActionError("Profile picture uploads are not enabled.");
  }
  const avatar = await normalizeAvatar(
    new Uint8Array(await file.arrayBuffer())
  );
  if (!avatar) {
    throw new ActionError("Choose a PNG, JPEG or WebP image.");
  }
  const stored = await storeAvatar(userId, avatar);
  await setUserImage(userId, stored.url);
  await cleanUp(userId, stored.file);
}

export async function removeAvatar(userId: string) {
  await setUserImage(userId, null);
  await cleanUp(userId);
}
