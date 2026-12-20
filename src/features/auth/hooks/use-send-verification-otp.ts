"use client";

import { useMutation } from "@tanstack/react-query";

import { unwrapActionResult } from "~/lib/action-result";

import { sendVerificationOtpAction } from "../actions/auth-action";
import type { SendVerificationOtpInput } from "../schemas";

export const useSendVerificationOTP = () =>
  useMutation({
    // Throw from mutationFn (not onSuccess) so the failure is a normal
    // mutation error that callers can handle with `onError` / `isError`.
    mutationFn: async (input: SendVerificationOtpInput) =>
      unwrapActionResult(await sendVerificationOtpAction(input)),
  });
