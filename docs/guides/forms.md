# Forms

Forms use [TanStack Form](https://tanstack.com/form) with the same zod schema the
Server Action validates with. `useAppForm` attaches the shared field components, so
most forms need no custom markup.

| Piece                       | Where                                        | What it does                                                  |
| --------------------------- | -------------------------------------------- | ------------------------------------------------------------- |
| `useAppForm`                | `src/shared/components/form/use-app-form.ts` | `useForm` plus `AppField`, `AppForm` and the components below |
| `TextField`, `OtpField`     | `src/shared/components/form/fields.tsx`      | label, input and error, bound to the surrounding field        |
| `SubmitButton`, `FormError` | `src/shared/components/form/fields.tsx`      | submit button with a spinner; the form-level error banner     |
| `useServerAction`           | `src/shared/hooks/use-server-action.ts`      | calls a Server Action and treats a failed result as a failure |
| `applyActionResult`         | `src/shared/utils/form.ts`                   | puts a failed result on the form; returns `true` on success   |
| `applyActionErrors`         | `src/shared/utils/form.ts`                   | same, without the return value                                |
| `submitForm`                | `src/shared/utils/form.ts`                   | `onSubmit` handler that stops the native submit               |
| `isFieldInvalid`            | `src/shared/utils/form.ts`                   | "touched and invalid", for fields that aren't a `TextField`   |

## Adding a form

**1. Schema** in the feature's `schemas.ts`. Reuse `~/lib/validators/common`:
`passwordValidator` for a password being chosen, `confirmPasswordSchema` when a form
has a password and a confirmation, `otpValidator` for codes. A schema never contains
`userId`; the action takes it from `ctx.user`.

**2. Action** built on the client that matches who may call it (see
[Server actions](../architecture/server-actions.md)), with `.metadata({ actionName })`
and `.inputSchema(schema)`.

**3. Hook** around `useServerAction`. Forms show errors themselves, so turn off the
error toast:

```ts
export const useCreateThing = () =>
  useServerAction(createThingAction, {
    toastErrors: false,
    successMessage: "Saved.",
  });
```

`successMessage`, `invalidate`, `refresh` and `onSuccess` only run when the result is
not a failure. A failed action (`serverError` or `validationErrors`) still resolves
the mutation, so never write your own success side effect without checking the
result.

**4. Component:**

```tsx
const { mutateAsync } = useCreateThing();

const form = useAppForm({
  defaultValues: { name: "" },
  validators: { onSubmit: thingSchema },
  onSubmit: async ({ value, formApi }) => {
    applyActionResult(await mutateAsync(value), formApi);
  },
});

return (
  <form onSubmit={submitForm(form)}>
    <FieldGroup>
      <form.AppForm>
        <form.FormError />
      </form.AppForm>

      <form.AppField name="name">
        {(field) => <field.TextField label="Name" autoComplete="name" />}
      </form.AppField>

      <form.AppForm>
        <form.SubmitButton submittingLabel="Saving…">Save</form.SubmitButton>
      </form.AppForm>
    </FieldGroup>
  </form>
);
```

When the next step depends on the outcome, use the return value:

```ts
const result = await mutateAsync(value);
if (!applyActionResult(result, formApi)) {
  return;
}
setStep("done");
```

## `TextField`

Used as `<field.TextField />` inside `form.AppField`. It reads the field from
context, so there is no `field` prop.

| Prop                                                            | Use                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `label`                                                         | required                                                                 |
| `type`, `placeholder`, `autoComplete`, `inputMode`, `maxLength` | passed to the `<input>`                                                  |
| `required`                                                      | defaults to `true`; sets the native `required` attribute                 |
| `description`                                                   | help text under the input and its error                                  |
| `labelAction`                                                   | something at the end of the label row, such as `<ForgotPasswordLink />`  |
| `inputAction`                                                   | something beside the input, such as a "Send code" button                 |
| `id`                                                            | defaults to the field name; set it when two forms on a page share a name |

## `OtpField`

`<field.OtpField />` renders the code input with `OTP_LENGTH` slots. Props:
`label` (optional) and `layout`, either `"compact"` (default, one centered group) or
`"spread"` (one box per digit across the full width, for full-page forms).

## Fields that aren't a `TextField`

Radios, switches and selects have no shared component. Use plain `form.Field`, mark
the control invalid with `isFieldInvalid(field)`, and show the form error with
`FormErrorAlert`. `src/features/notification/components/notification-settings.tsx` is
the example.

## Behavior worth knowing

- **Validation runs on submit** (`validators.onSubmit`), so errors don't appear while
  someone is typing. A field only gets `aria-invalid` once it has been touched, and
  submitting touches every field.
- **Field errors and the form error come from `applyActionResult`.** Validation
  errors are mapped onto their fields and the form gets a generic message; any other
  failure goes on the form as `FormError`. If both are present, validation errors win.
- **Confirmation fields only compare.** In `confirmPasswordSchema` the confirmation
  is a plain string checked against the password, so a weak password is reported
  once, on the password field.
- **`otpValidator` trims** the value before checking it, so a pasted code with
  spaces is accepted.
- **A button that isn't part of the form** (a "Send code" next to an input) has no
  field to show an error on. Leave `toastErrors` on for its hook so a failure is
  visible.

## Testing a form

See [Testing](testing.md#forms). In short: mock the Server Action module, drive the
form with `user-event`, and assert on what the user sees and on the single argument
the action received.
