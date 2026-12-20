import type { AnyFieldApi } from "@tanstack/react-form";
import type { ComponentProps, ReactNode } from "react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { isFieldInvalid } from "~/utils/form";

type TextFieldProps = Omit<
  ComponentProps<typeof Input>,
  "aria-invalid" | "name" | "onBlur" | "onChange" | "value"
> & {
  /** The field api from `<form.Field>`'s render prop. */
  field: AnyFieldApi;
  label: ReactNode;
  /** Help text shown under the input (and under its error). */
  description?: ReactNode;
  /** Sits at the end of the label row, e.g. a "Forgot password?" link. */
  labelAction?: ReactNode;
  /** Sits beside the input, e.g. a "Send code" button. */
  inputAction?: ReactNode;
};

/**
 * The label + input + error block every text-like form field uses. Render it
 * inside TanStack Form's `<form.Field>`:
 *
 * ```tsx
 * <form.Field name="email">
 *   {(field) => (
 *     <TextField field={field} label="Email" required type="email" />
 *   )}
 * </form.Field>
 * ```
 *
 * Any other prop (`type`, `placeholder`, `autoComplete`, `required`, ...) goes
 * to the `<input>`. `id` defaults to the field name; pass one when two forms
 * with the same field name share a page.
 */
export function TextField({
  field,
  label,
  description,
  labelAction,
  inputAction,
  id = field.name,
  ...inputProps
}: TextFieldProps) {
  const isInvalid = isFieldInvalid(field);
  const labelElement = <FieldLabel htmlFor={id}>{label}</FieldLabel>;

  return (
    <Field data-invalid={isInvalid}>
      {labelAction ? (
        <div className="flex items-center">
          {labelElement}
          {labelAction}
        </div>
      ) : (
        labelElement
      )}
      {inputAction ? (
        <div className="flex gap-2">
          <Input
            {...inputProps}
            aria-invalid={isInvalid}
            id={id}
            name={field.name}
            onBlur={field.handleBlur}
            onChange={(e) => field.handleChange(e.target.value)}
            // `?? ""`: optional fields (e.g. the delete-account password) start undefined.
            value={field.state.value ?? ""}
          />
          {inputAction}
        </div>
      ) : (
        <Input
          {...inputProps}
          aria-invalid={isInvalid}
          id={id}
          name={field.name}
          onBlur={field.handleBlur}
          onChange={(e) => field.handleChange(e.target.value)}
          // `?? ""`: optional fields (e.g. the delete-account password) start undefined.
          value={field.state.value ?? ""}
        />
      )}
      <FieldError errors={field.state.meta.errors} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}
