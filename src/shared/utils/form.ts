import type { FormEvent } from "react";

import { ErrorMessage } from "~/constants/error-message";

/** Map a flat record of field errors to TanStack Form's field error shape. */
export function mapToFormError(fieldErr: Record<string, string[]>) {
  return Object.fromEntries(
    Object.keys(fieldErr).map((i) => [
      i,
      [{ message: fieldErr[i]?.[0] ?? fieldErr[i] }],
    ])
  );
}

type ActionErrors = {
  validationErrors?: { fieldErrors: Record<string, string[]> } | undefined;
  serverError?: string | undefined;
};

/**
 * Puts a next-safe-action result's errors onto a TanStack form: field-level
 * validation errors (from the server-side schema) or a form-level server
 * error. Every form used to hand-copy this block.
 */
export function applyActionErrors(
  formApi: {
    // Method syntax on purpose: it is bivariant, so a concrete TanStack form
    // API (whose setErrorMap takes a more specific type) is assignable.
    // biome-ignore lint/style/useConsistentMethodSignatures: needed for that bivariance.
    setErrorMap(map: {
      onSubmit: { form: string; fields: Record<string, unknown> };
    }): void;
  },
  { validationErrors, serverError }: ActionErrors
) {
  if (validationErrors) {
    formApi.setErrorMap({
      onSubmit: {
        form: ErrorMessage.validation.failed,
        fields: mapToFormError(validationErrors.fieldErrors),
      },
    });
  } else if (serverError) {
    formApi.setErrorMap({ onSubmit: { form: serverError, fields: {} } });
  }
}

/** Show a field as invalid only after the user has touched it. */
export const isFieldInvalid = (field: {
  state: { meta: { isTouched: boolean; isValid: boolean } };
}) => field.state.meta.isTouched && !field.state.meta.isValid;

/** `<form onSubmit={submitForm(form)}>`: stops the native submit. */
export const submitForm =
  (form: { handleSubmit: () => unknown }) => (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    form.handleSubmit();
  };
