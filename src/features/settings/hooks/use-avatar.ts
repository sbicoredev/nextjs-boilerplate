"use client";

import { useServerAction } from "~/hooks/use-server-action";

import {
  removeAvatarAction,
  uploadAvatarAction,
} from "../actions/profile-action";

/** Pass a file to upload it, or `null` to remove the current picture. */
export const useUpdateAvatar = () =>
  useServerAction(
    (file: File | null) => {
      if (!file) {
        return removeAvatarAction();
      }
      const data = new FormData();
      data.set("file", file);
      return uploadAvatarAction(data);
    },
    {
      successMessage: (file) =>
        file ? "Profile picture updated." : "Profile picture removed.",
      refresh: true,
    }
  );
