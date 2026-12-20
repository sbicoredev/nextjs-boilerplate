import type { AnyFieldApi } from "@tanstack/react-form";
import { useForm } from "@tanstack/react-form";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { submitForm } from "~/utils/form";

import { TextField } from "./text-field";

const schema = z.object({ email: z.email("Enter a valid email address") });

function Harness({
  children,
  defaultValue = "",
  onSubmit = () => undefined,
  errorOnMount = false,
}: {
  children: (field: AnyFieldApi) => ReactNode;
  /** `null` starts the field as `undefined` (an optional field). A default parameter would swallow a real `undefined`. */
  defaultValue?: string | null;
  onSubmit?: (value: { email: string }) => void;
  /** Gives the field an error before anyone has touched it. */
  errorOnMount?: boolean;
}) {
  const form = useForm({
    defaultValues: {
      email: (defaultValue === null ? undefined : defaultValue) as string,
    },
    validators: { onBlur: schema, onSubmit: schema },
    onSubmit: ({ value }) => onSubmit(value),
  });
  return (
    <form onSubmit={submitForm(form)}>
      <form.Field
        name="email"
        validators={
          errorOnMount ? { onMount: () => "Needs attention" } : undefined
        }
      >
        {(field) => children(field)}
      </form.Field>
      <button type="submit">Go</button>
    </form>
  );
}

const invalidMarker = (input: HTMLElement) =>
  input.closest("[data-invalid]")?.getAttribute("data-invalid");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TextField", () => {
  it("labels the input and defaults id and name to the field name", () => {
    render(<Harness>{(f) => <TextField field={f} label="Email" />}</Harness>);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("id", "email");
    expect(input).toHaveAttribute("name", "email");
  });

  it("accepts a custom id (two forms with the same field name on one page)", () => {
    render(
      <Harness>
        {(f) => <TextField field={f} id="new-email" label="Email" />}
      </Harness>
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("id", "new-email");
  });

  it("passes everything else through to the <input>", () => {
    render(
      <Harness>
        {(f) => (
          <TextField
            autoComplete="email"
            field={f}
            inputMode="email"
            label="Email"
            maxLength={40}
            placeholder="you@example.com"
            required
            type="email"
          />
        )}
      </Harness>
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("placeholder", "you@example.com");
    expect(input).toHaveAttribute("autocomplete", "email");
    expect(input).toHaveAttribute("inputmode", "email");
    expect(input).toHaveAttribute("maxlength", "40");
    expect(input).toBeRequired();
  });

  it("writes what the user types to the form", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <Harness onSubmit={onSubmit}>
        {(f) => <TextField field={f} label="Email" />}
      </Harness>
    );
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    await user.click(screen.getByRole("button", { name: "Go" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: "ada@example.com" })
    );
  });

  it("shows no error until the field has been touched", async () => {
    const user = userEvent.setup();
    render(<Harness>{(f) => <TextField field={f} label="Email" />}</Harness>);
    const input = screen.getByLabelText("Email");
    await user.type(input, "not-an-email"); // typing alone: still untouched
    expect(screen.queryByText("Enter a valid email address")).toBeNull();
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(invalidMarker(input)).toBe("false");
  });

  it("flags the field after blur, then clears once the value is fixed", async () => {
    const user = userEvent.setup();
    render(<Harness>{(f) => <TextField field={f} label="Email" />}</Harness>);
    const input = screen.getByLabelText("Email");
    await user.type(input, "not-an-email");
    await user.tab();
    expect(
      await screen.findByText("Enter a valid email address")
    ).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(invalidMarker(input)).toBe("true");

    await user.clear(input);
    await user.type(input, "ada@example.com");
    await user.tab();
    await waitFor(() =>
      expect(screen.queryByText("Enter a valid email address")).toBeNull()
    );
    expect(input).toHaveAttribute("aria-invalid", "false");
  });

  it("shows errors for untouched fields when the form is submitted", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <Harness onSubmit={onSubmit}>
        {(f) => <TextField field={f} label="Email" />}
      </Harness>
    );
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(
      await screen.findByText("Enter a valid email address")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("renders a description, a label action and an input action", () => {
    render(
      <Harness>
        {(f) => (
          <TextField
            description="We never share it."
            field={f}
            inputAction={<button type="button">Send code</button>}
            label="Email"
            labelAction={<a href="/help">Need help?</a>}
          />
        )}
      </Harness>
    );
    expect(screen.getByText("We never share it.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Need help?" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send code" })
    ).toBeInTheDocument();
  });

  it("stays controlled when the field value starts undefined (optional fields)", async () => {
    // React only warns about "uncontrolled -> controlled" once the value
    // changes, so type into the field and watch for that warning.
    const errorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(
      <Harness defaultValue={null}>
        {(f) => <TextField field={f} label="Email" />}
      </Harness>
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveValue("");
    await user.type(input, "a");
    expect(input).toHaveValue("a");
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("only marks the field invalid (aria-invalid) once it has been touched", async () => {
    const user = userEvent.setup();
    render(
      <Harness errorOnMount>
        {(f) => <TextField field={f} label="Email" />}
      </Harness>
    );
    const input = screen.getByLabelText("Email");
    // An error exists, but the user hasn't interacted yet: no invalid styling.
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(invalidMarker(input)).toBe("false");

    await user.click(input);
    await user.tab(); // blur = touched
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(invalidMarker(input)).toBe("true");
  });

  it("keeps label and input as siblings unless a label/input action is given", () => {
    const plain = render(
      <Harness>{(f) => <TextField field={f} label="Email" />}</Harness>
    );
    const label = plain.getByText("Email");
    expect(label.parentElement).toBe(
      plain.getByLabelText("Email").parentElement
    );
    expect(
      plain.container.querySelector('[data-slot="field-description"]')
    ).toBeNull();
    plain.unmount();

    const withAction = render(
      <Harness>
        {(f) => (
          <TextField
            field={f}
            label="Email"
            labelAction={<a href="/x">Help</a>}
          />
        )}
      </Harness>
    );
    expect(withAction.getByText("Email").parentElement).not.toBe(
      withAction.getByLabelText("Email").parentElement
    );
  });
});
