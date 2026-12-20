import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AUTH_ROUTES } from "~/constants/auth";

import { ForgotPasswordLink } from "./forgot-password-link";

describe("ForgotPasswordLink", () => {
  it("links to the forgot-password page", () => {
    render(<ForgotPasswordLink />);
    // base-ui renders a non-native button as <a role="button">.
    const link = screen.getByText("Forgot your password?").closest("a");
    expect(link).toHaveAttribute("href", AUTH_ROUTES.forgotPassword);
  });
});
