"use client";

import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import Link from "next/link";
import type * as React from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Card, CardContent } from "~/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldSeparator,
} from "~/components/ui/field";
import type { OAuthProvider } from "~/constants/auth";
import { AUTH_ROUTES } from "~/constants/auth";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useSignUp } from "../hooks/use-signup";
import { signUpSchema } from "../schemas";
import { AuthSideImage } from "./auth-side-image";
import { LegalNotice } from "./legal-notice";
import { SocialSignIn } from "./social-sign-in";

export const SignUpForm = ({
  className,
  oauthProviders = [],
  ...props
}: React.ComponentProps<"div"> & {
  /** Providers configured on the server; empty hides the social buttons. */
  oauthProviders?: readonly OAuthProvider[];
}) => {
  const { mutateAsync, isSuccess } = useSignUp();

  const form = useForm({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    validators: { onSubmit: signUpSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync(value);
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  return (
    <div className={cn("w-full space-y-6 p-4", className)} {...props}>
      <Card className="max-w-full min-w-full overflow-hidden p-0 md:min-w-full">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={submitForm(form)}>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h2 className="text-2xl">Create your account</h2>
                <p className="text-sm text-balance text-muted-foreground">
                  Enter your email below to create your account
                </p>
              </div>

              <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
                {(errors) =>
                  errors && isSuccess ? (
                    <FormErrorAlert message={String(errors.toString())} />
                  ) : null
                }
              </form.Subscribe>

              <form.Field name="name">
                {(field) => (
                  <TextField
                    field={field}
                    label="Name"
                    placeholder="Enter your full name"
                    required
                  />
                )}
              </form.Field>

              <form.Field name="email">
                {(field) => (
                  <TextField
                    description="We&apos;ll use this to contact you. We will not share your email with anyone else."
                    field={field}
                    label="Email"
                    placeholder="Enter your email"
                    required
                    type="email"
                  />
                )}
              </form.Field>

              <Field>
                <Field className="grid grid-cols-2 gap-4">
                  <form.Field name="password">
                    {(field) => (
                      <TextField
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
                </Field>
                <FieldDescription>
                  Must be at least 8 characters long.
                </FieldDescription>
              </Field>

              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
                    {isSubmitting ? "Signing up…" : "Sign up"}
                  </ButtonSpinner>
                )}
              </form.Subscribe>
              {oauthProviders.length > 0 ? (
                <>
                  <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                    Or continue with
                  </FieldSeparator>
                  <SocialSignIn providers={oauthProviders} verb="Sign up" />
                </>
              ) : null}

              <FieldDescription className="text-center">
                Already have an account?{" "}
                <Link href={AUTH_ROUTES.signIn}>Sign in</Link>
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
