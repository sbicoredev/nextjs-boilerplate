import type { AnyFieldApi } from "@tanstack/react-form";
import { useForm } from "@tanstack/react-form";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { otpValidator } from "~/lib/validators/common";
import { submitForm } from "~/utils/form";

import { OtpField } from "./otp-field";

const schema = z.object({ otp: otpValidator });

function Harness({
  children,
  onSubmit = () => undefined,
}: {
  children: (field: AnyFieldApi) => ReactNode;
  onSubmit?: (value: { otp: string }) => void;
}) {
  const form = useForm({
    defaultValues: { otp: "" },
    validators: { onSubmit: schema },
    onSubmit: ({ value }) => onSubmit(value),
  });
  return (
    <form onSubmit={submitForm(form)}>
      <form.Field name="otp">{(field) => children(field)}</form.Field>
      <button type="submit">Go</button>
    </form>
  );
}

const slots = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="input-otp-slot"]');
const groups = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="input-otp-group"]');

describe("OtpField", () => {
  it("renders six slots by default, or as many as `length`", () => {
    const six = render(<Harness>{(f) => <OtpField field={f} />}</Harness>);
    expect(slots(six.container)).toHaveLength(6);
    six.unmount();

    const four = render(
      <Harness>{(f) => <OtpField field={f} length={4} />}</Harness>
    );
    expect(slots(four.container)).toHaveLength(4);
  });

  it("joined layout: one group; spaced layout: a group per slot plus the wrapper", () => {
    const joined = render(
      <Harness>{(f) => <OtpField field={f} layout="joined" />}</Harness>
    );
    expect(groups(joined.container)).toHaveLength(1);
    joined.unmount();

    const spaced = render(
      <Harness>{(f) => <OtpField field={f} layout="spaced" />}</Harness>
    );
    expect(groups(spaced.container)).toHaveLength(7);
  });

  it("links an optional label to the input", () => {
    render(
      <Harness>
        {(f) => <OtpField field={f} label="Verification code" />}
      </Harness>
    );
    expect(screen.getByLabelText("Verification code")).toHaveAttribute(
      "name",
      "otp"
    );
  });

  it("writes typed digits to the form and submits them", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <Harness onSubmit={onSubmit}>
        {(f) => <OtpField field={f} label="Code" />}
      </Harness>
    );
    await user.type(screen.getByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Go" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ otp: "123456" })
    );
  });

  it("ignores more digits than there are slots", async () => {
    const user = userEvent.setup();
    render(<Harness>{(f) => <OtpField field={f} label="Code" />}</Harness>);
    await user.type(screen.getByLabelText("Code"), "12345678");
    expect(screen.getByLabelText("Code")).toHaveValue("123456");
  });

  it("shows the schema error on submit and marks the field invalid", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <Harness onSubmit={onSubmit}>
        {(f) => <OtpField field={f} label="Code" />}
      </Harness>
    );
    await user.type(screen.getByLabelText("Code"), "123");
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(
      await screen.findByText("Enter the 6 digit code")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Code")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
