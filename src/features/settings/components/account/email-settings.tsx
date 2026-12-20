"use client";

import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Button } from "~/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { useAuth } from "~/contexts/auth-context";
import { applyActionErrors, submitForm } from "~/utils/form";

import {
  useChangeEmail,
  useRequestEmailChange,
  useSendCurrentEmailCode,
} from "../../hooks/use-change-email";
import { emailChangeSchema } from "../../schemas/profile-schema";

/** Applies a failed result to the form; returns whether the step succeeded. */
function applyResult(
  result: Parameters<typeof applyActionErrors>[1] | undefined,
  formApi: Parameters<typeof applyActionErrors>[0]
) {
  if (result?.validationErrors || result?.serverError) {
    applyActionErrors(formApi, result);
    return false;
  }
  return true;
}

const ErrorAlert = ({ message }: { message?: unknown }) =>
  message ? <FormErrorAlert message={String(message)} /> : null;

/**
 * Two-step email change (better-auth emailOTP `changeEmail`):
 *   1. prove you own the CURRENT address (code #1) and name the new one;
 *      a second code is then sent to the NEW address
 *   2. enter code #2 to switch.
 */
export const EmailSettingsForm = () => {
  const { user } = useAuth();
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const sendCurrentCode = useSendCurrentEmailCode();
  const requestChange = useRequestEmailChange();
  const confirmChange = useChangeEmail();

  const requestForm = useForm({
    defaultValues: { newEmail: "", otp: "" },
    validators: { onSubmit: emailChangeSchema },
    onSubmit: async ({ value, formApi }) => {
      const result = await requestChange.mutateAsync(value);
      if (applyResult(result, formApi)) {
        setPendingEmail(value.newEmail);
      }
    },
  });

  const confirmForm = useForm({
    defaultValues: { otp: "" },
    validators: {
      onSubmit: emailChangeSchema.omit({ newEmail: true }),
    },
    onSubmit: async ({ value, formApi }) => {
      if (!pendingEmail) {
        return;
      }
      const result = await confirmChange.mutateAsync({
        newEmail: pendingEmail,
        otp: value.otp,
      });
      if (applyResult(result, formApi)) {
        setPendingEmail(null);
        requestForm.reset();
        confirmForm.reset();
      }
    },
  });

  if (pendingEmail) {
    return (
      <form className="grid gap-6" onSubmit={submitForm(confirmForm)}>
        <FieldGroup>
          <p className="text-sm">
            We sent a 6 digit code to <strong>{pendingEmail}</strong>. Enter it
            to finish changing your email.
          </p>
          <confirmForm.Subscribe selector={(s) => s.errorMap.onSubmit}>
            {(errors) => <ErrorAlert message={errors} />}
          </confirmForm.Subscribe>
          <confirmForm.Field name="otp">
            {(field) => (
              <TextField
                autoComplete="one-time-code"
                field={field}
                id="confirm-otp"
                inputMode="numeric"
                label={<>Code sent to {pendingEmail}</>}
                maxLength={6}
              />
            )}
          </confirmForm.Field>
          <div className="flex gap-2">
            <Button
              onClick={() => setPendingEmail(null)}
              type="button"
              variant="secondary"
            >
              Back
            </Button>
            <confirmForm.Subscribe
              selector={(s) => [s.canSubmit, s.isSubmitting]}
            >
              {([canSubmit, isSubmitting]) => (
                <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
                  {isSubmitting ? "Confirming…" : "Confirm new email"}
                </ButtonSpinner>
              )}
            </confirmForm.Subscribe>
          </div>
        </FieldGroup>
      </form>
    );
  }

  return (
    <form className="grid gap-6" onSubmit={submitForm(requestForm)}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="current-email">Current email</FieldLabel>
          <Input disabled id="current-email" value={user.email} />
        </Field>

        <requestForm.Subscribe selector={(s) => s.errorMap.onSubmit}>
          {(errors) => <ErrorAlert message={errors} />}
        </requestForm.Subscribe>

        <requestForm.Field name="otp">
          {(field) => (
            <TextField
              autoComplete="one-time-code"
              description={`We email this code to ${user.email} to confirm it's really you.`}
              field={field}
              id="current-otp"
              inputAction={
                <ButtonSpinner
                  onClick={() => sendCurrentCode.mutate()}
                  spin={sendCurrentCode.isPending}
                  type="button"
                  variant="outline"
                >
                  Send code
                </ButtonSpinner>
              }
              inputMode="numeric"
              label="Code from your current email"
              maxLength={6}
            />
          )}
        </requestForm.Field>

        <requestForm.Field name="newEmail">
          {(field) => (
            <TextField
              autoComplete="email"
              field={field}
              id="new-email"
              label="New email"
              placeholder="you@example.com"
              type="email"
            />
          )}
        </requestForm.Field>

        <requestForm.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
          {([canSubmit, isSubmitting]) => (
            <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
              {isSubmitting ? "Sending code…" : "Update email"}
            </ButtonSpinner>
          )}
        </requestForm.Subscribe>
      </FieldGroup>
    </form>
  );
};
