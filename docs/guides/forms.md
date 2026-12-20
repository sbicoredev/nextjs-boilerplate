# Forms

Forms use [TanStack Form](https://tanstack.com/form), a zod schema shared with the
Server Action, and a small set of shared pieces. Copy this recipe for a new form.

| Piece               | Where                                        | What it does                                                |
| ------------------- | -------------------------------------------- | ----------------------------------------------------------- |
| `TextField`         | `src/shared/components/form/text-field.tsx`  | label + input + error (+ description, label/input actions)  |
| `OtpField`          | `src/shared/components/form/otp-field.tsx`   | six-digit code input                                        |
| `FormErrorAlert`    | `src/shared/components/form-error-alert.tsx` | the red banner for a failed request                         |
| `applyActionErrors` | `src/shared/utils/form.ts`                   | puts a Server Action's errors on the form                   |
| `submitForm`        | `src/shared/utils/form.ts`                   | `onSubmit` handler that stops the native submit             |
| `isFieldInvalid`    | `src/shared/utils/form.ts`                   | "touched and invalid", for fields that aren't a `TextField` |
| `getActionError`    | `src/shared/lib/action-result.ts`            | the error message of an action result, if any               |

## The recipe

**1. Schema** in the feature's `schemas.ts`. Reuse `~/lib/validators/common`:
`passwordValidator` for new passwords, `existingPasswordValidator` for sign-in and
"current password", `otpValidator` for codes. Never put `userId` in a schema; it
comes from `ctx.user`.

**2. Action** with the client that matches who may call it (see
[Server actions](../architecture/server-actions.md)), a `.metadata({ actionName })`
and `.inputSchema(schema)`.

**3. Hook** that returns the raw result. No toast in a form hook for errors, and no
"success" side effect without checking `getActionError(result)`: failures arrive as
data, so the mutation itself always "succeeds".

```ts
export const useCreateThing = () =>
  useMutation({
    mutationFn: (input: ThingInput) => createThingAction(input),
    onSuccess: (result) => {
      if (getActionError(result)) return; // the form shows the error
      toast.add({ type: "success", description: "Saved." });
    },
  });
```

**4. Component:**

```tsx
const { mutateAsync, isSuccess } = useCreateThing();

const form = useForm({
  defaultValues: { name: "" },
  validators: { onSubmit: thingSchema }, // the same schema as the action
  onSubmit: async ({ value, formApi }) => {
    const { validationErrors, serverError } = await mutateAsync(value);
    applyActionErrors(formApi, { validationErrors, serverError });
  },
});

<form onSubmit={submitForm(form)}>
  <FieldGroup>
    <form.Subscribe selector={(s) => s.errorMap.onSubmit}>
      {(errors) =>
        errors && isSuccess ? <FormErrorAlert message={String(errors)} /> : null
      }
    </form.Subscribe>

    <form.Field name="name">
      {(field) => <TextField field={field} label="Name" required />}
    </form.Field>

    <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
      {([canSubmit, isSubmitting]) => (
        <ButtonSpinner disabled={!canSubmit} spin={isSubmitting}>
          Save
        </ButtonSpinner>
      )}
    </form.Subscribe>
  </FieldGroup>
</form>;
```

## `TextField` props

`field` and `label` are required. Everything else on the `<input>` (`type`,
`placeholder`, `autoComplete`, `inputMode`, `required`, `maxLength`, ...) is passed
straight through.

| Prop          | Use                                                                                     |
| ------------- | --------------------------------------------------------------------------------------- |
| `description` | help text under the input (rendered after the error)                                    |
| `labelAction` | something at the end of the label row, e.g. `<ForgotPasswordLink />`                    |
| `inputAction` | something beside the input, e.g. a "Send code" button                                   |
| `id`          | defaults to the field name; set it when two forms with the same field name share a page |

```tsx
<form.Field name="password">
  {(field) => (
    <TextField
      field={field}
      label="Password"
      labelAction={<ForgotPasswordLink />}
      required
      type="password"
    />
  )}
</form.Field>;
```

`OtpField` takes `field`, an optional `label`, `length` (default 6) and
`layout` (`joined` or `spaced`). Radios, switches and selects aren't covered by
`TextField`; see `notification-settings.tsx`, and use `isFieldInvalid` for their
invalid state.

## Behavior worth knowing

- **Validate on submit** (`validators.onSubmit`), so errors don't appear while
  someone is still typing. A field only gets invalid styling (`aria-invalid`) once it
  has been touched, so the first submit marks everything at once.
- **The alert checks `isSuccess`** because a failed action still resolves the
  mutation; only a real network failure leaves it false.
- **Server errors come back as data.** `applyActionErrors` maps field errors onto
  the fields and everything else onto the form.

## Testing a form

See [Testing](testing.md#forms). In short: mock the Server Action module, drive the
form with `user-event`, and assert on what the user sees and on the arguments the
action received.
