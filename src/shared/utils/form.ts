import type { FormEvent } from "react";

import { ErrorMessage } from "~/constants/error-message";

type FieldErrors = Record<string, string[] | undefined>;

/** Maps a flat record of field errors to TanStack Form's per-field error shape. */
export function mapToFormError(fieldErrors: FieldErrors) {
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([name, messages]) => [
      name,
      [{ message: messages?.[0] ?? ErrorMessage.validation.failed }],
    ])
  );
}

type FormLike = {
  setErrorMap: (map: {
    onSubmit: { form: string; fields: Record<string, unknown> };
  }) => void;
};

type ActionErrors = {
  serverError?: string;
  validationErrors?: { fieldErrors: FieldErrors };
};

/**
 * Shows a failed Server Action result on a TanStack form: field errors on the
 * fields, anything else as the form-level error. Does nothing for a success.
 * Validation errors win over a server error.
 */
export function applyActionErrors(
  formApi: FormLike,
  result: ActionErrors | undefined
): void {
  if (result?.validationErrors) {
    formApi.setErrorMap({
      onSubmit: {
        form: ErrorMessage.validation.failed,
        fields: mapToFormError(result.validationErrors.fieldErrors),
      },
    });
    return;
  }
  if (result?.serverError) {
    formApi.setErrorMap({ onSubmit: { form: result.serverError, fields: {} } });
  }
}

/**
 * Same as `applyActionErrors`, but returns true when the result is a success,
 * so callers can continue (`if (!applyActionResult(result, formApi)) return;`).
 */
export function applyActionResult(
  result: ActionErrors | undefined,
  formApi: FormLike
): boolean {
  applyActionErrors(formApi, result);
  return !(result?.validationErrors || result?.serverError);
}

/** `<form onSubmit={submitForm(form)}>`: stops the native submit. */
export const submitForm =
  (form: { handleSubmit: () => unknown }) => (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    form.handleSubmit();
  };
