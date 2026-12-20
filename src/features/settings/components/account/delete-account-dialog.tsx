"use client";

import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import { ButtonSpinner } from "~/components/button-spinner";
import { ForgotPasswordLink } from "~/components/forgot-password-link";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { FieldGroup } from "~/components/ui/field";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useDeleteAccount } from "../../hooks/use-delete-account";
import { deleteAccountSchema } from "../../schemas/profile-schema";

export const DeleteAccountDialog = () => {
  const { mutateAsync, isPending, isSuccess } = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const closeDialog = () => setOpen(false);

  const form = useForm({
    defaultValues: {} as { password?: string },
    validators: { onSubmit: deleteAccountSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync({
        // Blank for accounts without a password (Google/GitHub sign-in).
        password: value.password || undefined,
      });
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <ButtonSpinner spin={isPending} variant={"destructive"}>
            Delete Account
          </ButtonSpinner>
        }
      />

      <DialogContent>
        <DialogTitle>Are you sure to delete?</DialogTitle>
        <DialogDescription className="text-justify">
          Once your account is deleted, all of its resources and data will also
          be permanently deleted. Please enter your password to confirm you
          would like to permanently delete your account. If you signed up with
          Google or GitHub and never set a password, leave it blank.
        </DialogDescription>
        <form onSubmit={submitForm(form)}>
          <FieldGroup>
            <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
              {(errors) =>
                errors && isSuccess ? (
                  <FormErrorAlert message={String(errors.toString())} />
                ) : null
              }
            </form.Subscribe>

            <form.Field name="password">
              {(field) => (
                <TextField
                  field={field}
                  label="Password"
                  labelAction={<ForgotPasswordLink />}
                  type="password"
                />
              )}
            </form.Field>
          </FieldGroup>
          <DialogFooter className="mt-4 gap-2">
            <DialogClose
              onClick={closeDialog}
              render={<Button variant="secondary" />}
            >
              Cancel
            </DialogClose>

            <form.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
            >
              {([canSubmit, isSubmitting]) => (
                <ButtonSpinner
                  disabled={!canSubmit}
                  spin={isSubmitting}
                  variant="destructive"
                >
                  {isSubmitting ? "Deleting..." : "Delete account"}
                </ButtonSpinner>
              )}
            </form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
