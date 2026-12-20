"use client";

import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import Link from "next/link";
import type * as React from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { ForgotPasswordLink } from "~/components/forgot-password-link";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Card, CardContent } from "~/components/ui/card";
import {
  FieldDescription,
  FieldGroup,
  FieldSeparator,
} from "~/components/ui/field";
import type { OAuthProvider } from "~/constants/auth";
import { AUTH_ROUTES } from "~/constants/auth";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useSignIn } from "../hooks/use-signin";
import { signInSchema } from "../schemas";
import { AuthSideImage } from "./auth-side-image";
import { LegalNotice } from "./legal-notice";
import { SocialSignIn } from "./social-sign-in";

export const SignInForm = ({
  className,
  oauthProviders = [],
  ...props
}: React.ComponentProps<"div"> & {
  /** Providers configured on the server; empty hides the social buttons. */
  oauthProviders?: readonly OAuthProvider[];
}) => {
  const { mutateAsync, isSuccess } = useSignIn();

  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: signInSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync(value);
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  return (
    <div className={cn("w-full space-y-6 p-4", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={submitForm(form)}>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h2 className="text-2xl">Welcome back</h2>
                <p className="text-balance text-muted-foreground">
                  Login to your account
                </p>
              </div>

              <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
                {(errors) =>
                  errors && isSuccess ? (
                    <FormErrorAlert message={String(errors.toString())} />
                  ) : null
                }
              </form.Subscribe>

              <form.Field name="email">
                {(field) => (
                  <TextField
                    field={field}
                    label="Email"
                    placeholder="Enter your email"
                    required
                    type="email"
                  />
                )}
              </form.Field>

              <form.Field name="password">
                {(field) => (
                  <TextField
                    field={field}
                    label="Password"
                    labelAction={<ForgotPasswordLink />}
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
                    {isSubmitting ? "Signing in…" : "Sign in"}
                  </ButtonSpinner>
                )}
              </form.Subscribe>

              {oauthProviders.length > 0 ? (
                <>
                  <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                    Or continue with
                  </FieldSeparator>
                  <SocialSignIn providers={oauthProviders} verb="Continue" />
                </>
              ) : null}

              <FieldDescription className="text-center">
                Don&apos;t have an account?{" "}
                <Link href={AUTH_ROUTES.signUp}>Sign up</Link>
              </FieldDescription>
            </FieldGroup>
          </form>
          <AuthSideImage />
        </CardContent>
      </Card>
      <LegalNotice />
    </div>
  );
};
