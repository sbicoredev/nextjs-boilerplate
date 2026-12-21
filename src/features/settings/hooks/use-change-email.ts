"use client";

import { useServerAction } from "~/hooks/use-server-action";

import {
  changeEmailAction,
  requestEmailChangeAction,
  sendCurrentEmailCodeAction,
} from "../actions/profile-action";

export const useSendCurrentEmailCode = () =>
  // A standalone button, no form field to show an error on: toast failures.
  useServerAction(sendCurrentEmailCodeAction, {
    successMessage: "Code sent to your current email address.",
  });

export const useRequestEmailChange = () =>
  useServerAction(requestEmailChangeAction, { toastErrors: false });

export const useChangeEmail = () =>
  useServerAction(changeEmailAction, {
    toastErrors: false,
    successMessage: "Email address updated.",
    refresh: true,
  });
