"use client";

import { useForm } from "@tanstack/react-form";

import { ButtonSpinner } from "~/components/button-spinner";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { FieldGroup } from "~/components/ui/field";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useChangePassword } from "../../hooks/use-change-password";
import { updatePasswordSchema } from "../../schemas/profile-schema";

export const PasswordUpdateForm = () => {
  const { mutateAsync, isSuccess } = useChangePassword();

  const form = useForm({
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    validators: { onSubmit: updatePasswordSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync(value);
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  return (
    <form onSubmit={submitForm(form)}>
      <FieldGroup>
        <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
          {(errors) =>
            errors && isSuccess ? (
              <FormErrorAlert message={String(errors.toString())} />
            ) : null
          }
        </form.Subscribe>

        <form.Field name="currentPassword">
          {(field) => (
            <TextField
              field={field}
              label="Current Password"
              required
              type="password"
            />
          )}
        </form.Field>

        <form.Field name="newPassword">
          {(field) => (
            <TextField
              field={field}
              label="New Password"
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
              {isSubmitting ? "Updating..." : "Update"}
            </ButtonSpinner>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
};
