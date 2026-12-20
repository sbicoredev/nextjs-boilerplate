import type { AnyFieldApi } from "@tanstack/react-form";
import type { ReactNode } from "react";

import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "~/components/ui/input-otp";
import { isFieldInvalid } from "~/utils/form";

const SLOT_INDEXES = [0, 1, 2, 3, 4, 5, 6, 7] as const;

type OtpFieldProps = {
  /** The field api from `<form.Field>`'s render prop. */
  field: AnyFieldApi;
  /** Optional; the code input is also usable without a visible label. */
  label?: ReactNode;
  /** Number of digits, 1 to 8. The app's codes are 6 digits. */
  length?: number;
  /** `joined`: slots share one border, centred. `spaced`: separate boxes spread across the width. */
  layout?: "joined" | "spaced";
};

/** A one-time-code input wired to a TanStack Form field. */
export function OtpField({
  field,
  label,
  length = 6,
  layout = "joined",
}: OtpFieldProps) {
  const isInvalid = isFieldInvalid(field);
  const indexes = SLOT_INDEXES.slice(0, length);

  return (
    <Field data-invalid={isInvalid}>
      {label ? <FieldLabel htmlFor={field.name}>{label}</FieldLabel> : null}
      <InputOTP
        aria-invalid={isInvalid}
        className={layout === "spaced" ? "bg-secondary" : undefined}
        id={field.name}
        maxLength={length}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={field.handleChange}
        value={field.state.value}
      >
        {layout === "spaced" ? (
          <InputOTPGroup className="gap-be w-full justify-between">
            {indexes.map((index) => (
              <InputOTPGroup key={index}>
                <InputOTPSlot className="size-12" index={index} />
              </InputOTPGroup>
            ))}
          </InputOTPGroup>
        ) : (
          <InputOTPGroup className="min-w-full place-content-center">
            {indexes.map((index) => (
              <InputOTPSlot index={index} key={index} />
            ))}
          </InputOTPGroup>
        )}
      </InputOTP>
      <FieldError errors={field.state.meta.errors} />
    </Field>
  );
}
