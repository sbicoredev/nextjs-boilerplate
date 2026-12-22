"use client";

import { useServerAction } from "~/hooks/use-server-action";

import { updateProfileAction } from "../actions/profile-action";

export const useUpdateProfile = () =>
  useServerAction(updateProfileAction, {
    toastErrors: false,
    successMessage: "Profile updated.",
    refresh: true,
  });
