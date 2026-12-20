"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { XIcon } from "lucide-react";
import Image from "next/image";

import { ButtonSpinner } from "~/components/button-spinner";
import { TextField } from "~/components/form/text-field";
import { FormErrorAlert } from "~/components/form-error-alert";
import { Button } from "~/components/ui/button";
import { FieldGroup } from "~/components/ui/field";
import { Skeleton } from "~/components/ui/skeleton";
import { useAuth } from "~/contexts/auth-context";
import { applyActionErrors, submitForm } from "~/utils/form";

import { useUpdateProfile } from "../../hooks/use-update-profile";
import { updateProfileSchema } from "../../schemas/profile-schema";

export const AccountDetailsForm = () => {
  const { user } = useAuth();
  const { mutateAsync, isSuccess } = useUpdateProfile();

  const form = useForm({
    defaultValues: {
      name: user.name ?? "",
      image: user.image ?? "",
    },
    validators: { onSubmit: updateProfileSchema },
    onSubmit: async ({ value, formApi }) => {
      const { validationErrors, serverError } = await mutateAsync(value);
      applyActionErrors(formApi, { validationErrors, serverError });
    },
  });

  // Subscribed (unlike getFieldValue) so removing the picture re-renders.
  const formAvatar = useStore(form.store, (state) => state.values.image);

  return (
    <form
      className="grid gap-6 space-y-0 md:grid-cols-2"
      onSubmit={submitForm(form)}
    >
      <FieldGroup>
        <div>
          <p className="mb-4 text-sm font-medium">Profile picture</p>
          {formAvatar ? (
            <div className="flex gap-4">
              <Image
                alt="user avatar"
                className="size-50 rounded-full border object-cover shadow-md"
                height={150}
                // Arbitrary remote URL (e.g. Google/GitHub avatar): skip the
                // optimizer, which only serves hosts listed in next.config.
                src={formAvatar}
                unoptimized
                width={150}
              />
              <Button
                aria-label="Remove profile picture"
                className="size-8"
                onClick={() => form.setFieldValue("image", "")}
                size={"icon"}
                type="button"
                variant={"destructive"}
              >
                <XIcon />
              </Button>
            </div>
          ) : (
            <Skeleton className="size-50 rounded-full border" />
          )}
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
              placeholder="Jhon Doe"
              required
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
