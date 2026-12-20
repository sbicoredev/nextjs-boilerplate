"use client";

import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import Link from "next/link";
import type * as React from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { OtpField } from "~/components/form/otp-field";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Card, CardContent } from "~/components/ui/card";
import { FieldDescription, FieldGroup } from "~/components/ui/field";
import { AUTH_ROUTES } from "~/constants/auth";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useResetPassword } from "../hooks/use-reset-password";
import { resetPasswordSchema } from "../schemas";
import { AuthSideImage } from "./auth-side-image";

type Props = React.ComponentProps<"div"> & {
  email: string;
};

export const ResetPasswordForm = ({ email, className, ...props }: Props) => {
  const { mutateAsync, isSuccess } = useResetPassword();

  const form = useForm({
    defaultValues: {
      email,
      otp: "",
      password: "",
      confirmPassword: "",
    },
    validators: { onSubmit: resetPasswordSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync(value);
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  return (
    <div className={cn("w-full p-4", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid min-h-130 p-0 md:grid-cols-2">
          <form
            className="content-center p-6 md:p-8"
            onSubmit={submitForm(form)}
          >
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h2 className="text-2xl">Enter new Password</h2>
                <p className="text-balance text-muted-foreground">
                  Update your password
                </p>
              </div>

              <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
                {(errors) =>
                  errors && isSuccess ? (
                    <FormErrorAlert message={String(errors.toString())} />
                  ) : null
                }
              </form.Subscribe>

              <form.Field name="otp">
                {(field) => (
                  <OtpField field={field} label="OTP" layout="spaced" />
                )}
              </form.Field>

              <form.Field name="password">
                {(field) => (
                  <TextField
                    description="Must be at least 8 characters long."
                    field={field}
                    label="Password"
                    placeholder="Enter your password"
                    required
                    type="password"
                  />
                )}
              </form.Field>

              <form.Field name="confirmPassword">
                {(field) => (
                  <TextField
                    field={field}
                    label="Confirm Password"
                    placeholder="Enter your password"
                    required
                    type="password"
                  />
                )}
              </form.Field>

              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
                    {isSubmitting ? "Updating…" : "Update Password"}
                  </ButtonSpinner>
                )}
              </form.Subscribe>

              <FieldDescription className="text-center">
                Back to <Link href={AUTH_ROUTES.signIn}>Sign in</Link>
              </FieldDescription>
            </FieldGroup>
          </form>
          <AuthSideImage />
        </CardContent>
      </Card>
    </div>
  );
};
