"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { useAppForm } from "~/components/form/use-app-form";
import { Button } from "~/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { toast } from "~/components/ui/toast";
import { OTP_LENGTH } from "~/constants/limits";
import { useAuth } from "~/contexts/auth-context";
import { applyActionResult, submitForm } from "~/utils/form";

import {
  useChangeEmail,
  useRequestEmailChange,
  useSendCurrentEmailCode,
} from "../../hooks/use-change-email";
import { emailChangeSchema } from "../../schemas/profile-schema";

/**
 * Two-step email change (better-auth emailOTP `changeEmail`):
 *   1. prove you own the CURRENT address (code #1) and name the new one;
 *      a second code is then sent to the NEW address
 *   2. enter code #2 to switch.
 */
export const EmailSettingsForm = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const sendCurrentCode = useSendCurrentEmailCode();
  const requestChange = useRequestEmailChange();
  const confirmChange = useChangeEmail();

  const requestForm = useAppForm({
    defaultValues: { newEmail: "", otp: "" },
    validators: { onSubmit: emailChangeSchema },
    onSubmit: async ({ value, formApi }) => {
      const result = await requestChange.mutateAsync(value);
      if (applyActionResult(result, formApi)) {
        setPendingEmail(value.newEmail);
      }
    },
  });

  const confirmForm = useAppForm({
    defaultValues: { otp: "" },
    validators: {
      onSubmit: emailChangeSchema.pick({ otp: true }),
    },
    onSubmit: async ({ value, formApi }) => {
      if (!pendingEmail) {
        return;
      }
      const result = await confirmChange.mutateAsync({
        newEmail: pendingEmail,
        otp: value.otp,
      });
      if (!applyActionResult(result, formApi)) {
        return;
      }
      setPendingEmail(null);
      requestForm.reset();
      confirmForm.reset();
      toast.add({ type: "success", description: "Email address updated." });
      router.refresh();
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
          <confirmForm.AppForm>
            <confirmForm.FormError />
          </confirmForm.AppForm>
          <confirmForm.AppField name="otp">
            {(field) => (
              <field.TextField
                autoComplete="one-time-code"
                id="confirm-otp"
                inputMode="numeric"
                label={`Code sent to ${pendingEmail}`}
                maxLength={OTP_LENGTH}
              />
            )}
          </confirmForm.AppField>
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

        <requestForm.AppForm>
          <requestForm.FormError />
        </requestForm.AppForm>

        <requestForm.AppField name="otp">
          {(field) => (
            <field.TextField
              autoComplete="one-time-code"
              description={`We email this code to ${user.email} to confirm it's really you.`}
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
        </requestForm.AppField>

        <requestForm.AppField name="newEmail">
          {(field) => (
            <field.TextField
              autoComplete="email"
              id="new-email"
              label="New email"
              placeholder="you@example.com"
              required={false}
              type="email"
            />
          )}
        </requestForm.AppField>

        <requestForm.AppForm>
          <requestForm.SubmitButton submittingLabel="Sending code…">
            Update email
          </requestForm.SubmitButton>
        </requestForm.AppForm>
      </FieldGroup>
    </form>
  );
};
