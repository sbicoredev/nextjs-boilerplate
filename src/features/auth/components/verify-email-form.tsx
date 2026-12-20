"use client";

import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import { ArrowRightIcon, CheckCircleIcon } from "lucide-react";
import Link from "next/link";

import { ButtonSpinner } from "~/components/button-spinner";
import { OtpField } from "~/components/form/otp-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Field, FieldGroup } from "~/components/ui/field";
import { AUTH_ROUTES } from "~/constants/auth";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useSendVerificationOTP } from "../hooks/use-send-verification-otp";
import { useVerifyEmail } from "../hooks/use-verify-email";
import { verifyEmailSchema } from "../schemas";

type Props = React.ComponentProps<"div"> & {
  email: string;
};

export const VerifyEmailForm = ({ email, className, ...props }: Props) => {
  const { mutateAsync, isSuccess, isPending: isVerifying } = useVerifyEmail();
  const { mutate: resendOTP, isPending: isSendingOTP } =
    useSendVerificationOTP();

  const form = useForm({
    defaultValues: { otp: "" },
    validators: { onSubmit: verifyEmailSchema.omit({ email: true }) },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync({
        email,
        otp: value.otp,
      });
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  if (isSuccess && !form.state.errorMap.onSubmit) {
    return (
      <div className={cn("space-y-6", className)} {...props}>
        <div className="flex flex-col items-center justify-center gap-4 rounded-md">
          <CheckCircleIcon className="size-14 animate-bounce text-green-500" />
          <h3>Email verification successfull</h3>
          <Button
            nativeButton={false}
            render={<Link href={AUTH_ROUTES.signIn} />}
          >
            Go to sign in
            <ArrowRightIcon />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", className)} {...props}>
      <Card className="max-w-lg min-w-sm overflow-hidden">
        <CardHeader className="text-center">
          <CardTitle>Verify your email</CardTitle>
          <CardDescription>
            <p className="text-center">
              Enter the verification code sent to your email <br /> {email}
            </p>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitForm(form)}>
            <FieldGroup>
              <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
                {(errors) =>
                  errors && isSuccess ? (
                    <FormErrorAlert message={String(errors.toString())} />
                  ) : null
                }
              </form.Subscribe>

              <form.Field name="otp">
                {(field) => <OtpField field={field} />}
              </form.Field>

              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
                    {isSubmitting ? "Verifing…" : "Verify"}
                  </ButtonSpinner>
                )}
              </form.Subscribe>

              <Field>
                <ButtonSpinner
                  disabled={isSendingOTP || isVerifying}
                  onClick={() =>
                    resendOTP({ email, type: "email-verification" })
                  }
                  size={"sm"}
                  spin={isSendingOTP}
                  type="button"
                  variant={"link"}
                >
                  Didn't receive a code? Resend
                </ButtonSpinner>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <Button
            className="font-normal"
            nativeButton={false}
            render={<Link href={AUTH_ROUTES.signUp} />}
            size="sm"
            variant="link"
          >
            Back to Sign Up
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
