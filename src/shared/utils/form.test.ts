import { describe, expect, it, vi } from "vitest";

import { ErrorMessage } from "~/constants/error-message";

import {
  applyActionErrors,
  isFieldInvalid,
  mapToFormError,
  submitForm,
} from "./form";

describe("mapToFormError", () => {
  it("keeps the first message per field", () => {
    expect(mapToFormError({ email: ["bad", "worse"] })).toEqual({
      email: [{ message: "bad" }],
    });
  });
});

describe("applyActionErrors", () => {
  it("maps validation errors onto fields with a form-level message", () => {
    const formApi = { setErrorMap: vi.fn() };
    applyActionErrors(formApi, {
      validationErrors: { fieldErrors: { email: ["Enter a valid email"] } },
    });
    expect(formApi.setErrorMap).toHaveBeenCalledWith({
      onSubmit: {
        form: ErrorMessage.validation.failed,
        fields: { email: [{ message: "Enter a valid email" }] },
      },
    });
  });

  it("puts a server error on the form", () => {
    const formApi = { setErrorMap: vi.fn() };
    applyActionErrors(formApi, { serverError: "Too many requests." });
    expect(formApi.setErrorMap).toHaveBeenCalledWith({
      onSubmit: { form: "Too many requests.", fields: {} },
    });
  });

  it("does nothing when the action succeeded", () => {
    const formApi = { setErrorMap: vi.fn() };
    applyActionErrors(formApi, {});
    expect(formApi.setErrorMap).not.toHaveBeenCalled();
  });

  it("validation errors win over a server error", () => {
    const formApi = { setErrorMap: vi.fn() };
    applyActionErrors(formApi, {
      validationErrors: { fieldErrors: { a: ["x"] } },
      serverError: "ignored",
    });
    expect(formApi.setErrorMap).toHaveBeenCalledTimes(1);
    expect(formApi.setErrorMap.mock.calls[0]?.[0].onSubmit.form).toBe(
      ErrorMessage.validation.failed
    );
  });
});

describe("isFieldInvalid", () => {
  const field = (isTouched: boolean, isValid: boolean) => ({
    state: { meta: { isTouched, isValid } },
  });
  it("only flags a field once it has been touched", () => {
    expect(isFieldInvalid(field(false, false))).toBe(false);
    expect(isFieldInvalid(field(true, false))).toBe(true);
    expect(isFieldInvalid(field(true, true))).toBe(false);
  });
});

describe("submitForm", () => {
  it("blocks the native submit and hands over to the form", () => {
    const form = { handleSubmit: vi.fn() };
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
    submitForm(form)(event as never);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(form.handleSubmit).toHaveBeenCalledTimes(1);
  });
});
