"use client";

import { useMutation } from "@tanstack/react-query";

import { toast } from "~/components/ui/toast";
import { getActionError } from "~/lib/action-result";

import { changePasswordAction } from "../actions/profile-action";
import type { UpdatePasswordInput } from "../schemas/profile-schema";

export const useChangePassword = () =>
  useMutation({
    mutationFn: (input: UpdatePasswordInput) => changePasswordAction(input),
    onSuccess: (result) => {
      // Errors arrive as data: the form shows them, so don't claim success.
      if (getActionError(result)) {
        return;
      }
      toast.add({ type: "success", description: "Password updated." });
    },
  });
