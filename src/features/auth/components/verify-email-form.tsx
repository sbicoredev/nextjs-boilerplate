"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState } from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { useAppForm } from "~/components/form/use-app-form";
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
import { AUTH_REDIRECT_PATHS, AUTH_ROUTES } from "~/constants/auth";
import { applyActionResult, submitForm } from "~/utils/form";

import { useSendVerificationOTP } from "../hooks/use-send-verification-otp";
import { useVerifyEmail } from "../hooks/use-verify-email";
import { verifyEmailSchema } from "../schemas";

type Props = React.ComponentProps<"div"> & {
  email: string;
};

export const VerifyEmailForm = ({ email, className, ...props }: Props) => {
  const { mutateAsync, isPending: isVerifying } = useVerifyEmail();
  const { mutate: resendOTP, isPending: isSendingOTP } =
    useSendVerificationOTP();

  const [verified, setVerified] = useState(false);

  const form = useAppForm({
    defaultValues: { otp: "" },
    validators: { onSubmit: verifyEmailSchema.omit({ email: true }) },
    onSubmit: async ({ value, formApi }) => {
      // The action does not redirect: the sign-up cookie must stay until the
      // person leaves this page (see signInWithPasswordAction), so a success
      // is shown here with a link on to sign-in.
      const result = await mutateAsync({ email, otp: value.otp });
      if (applyActionResult(result, formApi)) {
        setVerified(true);
      }
    },
  });

  if (verified) {
    return (
      <div className={cn("space-y-6", className)} {...props}>
        <Card className="max-w-lg min-w-sm overflow-hidden">
          <CardHeader className="text-center">
            <CardTitle>Email verification successfull</CardTitle>
            <CardDescription>
              Your email {email} is verified. You can sign in now.
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button
              nativeButton={false}
              render={<Link href={AUTH_REDIRECT_PATHS.afterEmailVerified} />}
            >
              Go to sign in
            </Button>
          </CardFooter>
        </Card>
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
              <form.AppForm>
                <form.FormError />
              </form.AppForm>

              <form.AppField name="otp">
                {(field) => <field.OtpField />}
              </form.AppField>

              <form.AppForm>
                <form.SubmitButton submittingLabel="Verifying…">
                  Verify
                </form.SubmitButton>
              </form.AppForm>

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
