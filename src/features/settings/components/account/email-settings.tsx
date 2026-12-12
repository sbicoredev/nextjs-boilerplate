"use client";

import { useForm } from "@tanstack/react-form";
import { AlertTriangleIcon } from "lucide-react";
import { useState } from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { ErrorMessage } from "~/constants/error-message";
import { useAuth } from "~/contexts/auth-context";
import { mapToFormError } from "~/utils/form";

import {
  useChangeEmail,
  useRequestEmailChange,
  useSendCurrentEmailCode,
} from "../../hooks/use-change-email";
import {
  changeEmailSchema,
  requestEmailChangeSchema,
} from "../../schemas/profile-schema";

type ActionResult =
  | {
      validationErrors?: { fieldErrors: Record<string, string[]> };
      serverError?: string;
    }
  | undefined;

/** Maps a next-safe-action result onto a TanStack form's submit errors.
 * Returns true when the action succeeded. */
function applyResult(
  result: ActionResult,
  formApi: {
    setErrorMap: (map: {
      onSubmit: { form: string; fields: Record<string, unknown> };
    }) => void;
  }
) {
  if (result?.validationErrors) {
    formApi.setErrorMap({
      onSubmit: {
        form: ErrorMessage.validation.failed,
        fields: mapToFormError(result.validationErrors.fieldErrors),
      },
    });
    return false;
  }
  if (result?.serverError) {
    formApi.setErrorMap({ onSubmit: { form: result.serverError, fields: {} } });
    return false;
  }
  return true;
}

const ErrorAlert = ({ message }: { message?: unknown }) =>
  message ? (
    <Alert className="border border-red-500/20 bg-red-500/10">
      <AlertTriangleIcon />
      <AlertTitle>Request Error</AlertTitle>
      <AlertDescription>{String(message)}</AlertDescription>
    </Alert>
  ) : null;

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
    validators: { onSubmit: requestEmailChangeSchema },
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
      onSubmit: changeEmailSchema.omit({ newEmail: true }),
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
      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          confirmForm.handleSubmit();
        }}
      >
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
              <Field
                data-invalid={
                  field.state.meta.isTouched && !field.state.meta.isValid
                }
              >
                <FieldLabel htmlFor="confirm-otp">
                  Code sent to {pendingEmail}
                </FieldLabel>
                <Input
                  autoComplete="one-time-code"
                  id="confirm-otp"
                  inputMode="numeric"
                  maxLength={6}
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  value={field.state.value}
                />
                <FieldError errors={field.state.meta.errors} />
              </Field>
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
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        requestForm.handleSubmit();
      }}
    >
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
            <Field
              data-invalid={
                field.state.meta.isTouched && !field.state.meta.isValid
              }
            >
              <FieldLabel htmlFor="current-otp">
                Code from your current email
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  autoComplete="one-time-code"
                  id="current-otp"
                  inputMode="numeric"
                  maxLength={6}
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  value={field.state.value}
                />
                <ButtonSpinner
                  onClick={() => sendCurrentCode.mutate()}
                  spin={sendCurrentCode.isPending}
                  type="button"
                  variant="outline"
                >
                  Send code
                </ButtonSpinner>
              </div>
              <FieldDescription>
                We email this code to {user.email} to confirm it's really you.
              </FieldDescription>
              <FieldError errors={field.state.meta.errors} />
            </Field>
          )}
        </requestForm.Field>

        <requestForm.Field name="newEmail">
          {(field) => (
            <Field
              data-invalid={
                field.state.meta.isTouched && !field.state.meta.isValid
              }
            >
              <FieldLabel htmlFor="new-email">New email</FieldLabel>
              <Input
                autoComplete="email"
                id="new-email"
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="you@example.com"
                type="email"
                value={field.state.value}
              />
              <FieldError errors={field.state.meta.errors} />
            </Field>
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
