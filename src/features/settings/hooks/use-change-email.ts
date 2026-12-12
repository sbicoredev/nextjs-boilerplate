"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { toast } from "~/components/ui/toast";

import {
  changeEmailAction,
  requestEmailChangeAction,
  sendCurrentEmailCodeAction,
} from "../actions/profile-action";
import type {
  ChangeEmailInput,
  RequestEmailChangeInput,
} from "../schemas/profile-schema";

export const useSendCurrentEmailCode = () =>
  useMutation({
    mutationFn: () => sendCurrentEmailCodeAction(),
    onSuccess: (result) => {
      if (result?.serverError) {
        toast.add({ type: "error", description: result.serverError });
        return;
      }
      toast.add({
        type: "success",
        description: "Code sent to your current email address.",
      });
    },
  });

export const useRequestEmailChange = () =>
  useMutation({
    mutationFn: (input: RequestEmailChangeInput) =>
      requestEmailChangeAction(input),
  });

export const useChangeEmail = () => {
  const router = useRouter();
  return useMutation({
    mutationFn: (input: ChangeEmailInput) => changeEmailAction(input),
    onSuccess: (result) => {
      if (result?.serverError || result?.validationErrors) {
        return;
      }
      toast.add({ type: "success", description: "Email address updated." });
      // Re-run the dashboard layout so AuthContext picks up the new email.
      router.refresh();
    },
  });
};
