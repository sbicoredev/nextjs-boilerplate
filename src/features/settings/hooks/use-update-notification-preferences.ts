"use client";

import { useMutation } from "@tanstack/react-query";

import { toast } from "~/components/ui/toast";
import type { UpdatePreferencesInput } from "~/features/notification";
import { updatePreferencesAction } from "~/features/notification";

export const useUpdateNotificationPreferences = () =>
  useMutation({
    mutationFn: (input: UpdatePreferencesInput) =>
      updatePreferencesAction(input),
    onSuccess: (result) => {
      if (result?.data) {
        toast.add({ type: "success", description: "Preferences saved." });
      }
    },
  });
