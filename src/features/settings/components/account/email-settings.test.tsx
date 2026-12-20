import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toast } from "~/components/ui/toast";
import { AuthContext } from "~/contexts/auth-context";
import { getForm, renderWithQuery } from "~/shared/test/render-with-query";

import {
  changeEmailAction,
  requestEmailChangeAction,
  sendCurrentEmailCodeAction,
} from "../../actions/profile-action";
import { EmailSettingsForm } from "./email-settings";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("~/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("../../actions/profile-action", () => ({
  changeEmailAction: vi.fn(),
  requestEmailChangeAction: vi.fn(),
  sendCurrentEmailCodeAction: vi.fn(),
}));

const mockAction = (fn: unknown) => fn as ReturnType<typeof vi.fn>;
const sendCode = mockAction(sendCurrentEmailCodeAction);
const requestChange = mockAction(requestEmailChangeAction);
const confirmChange = mockAction(changeEmailAction);

const auth = {
  user: {
    id: "u1",
    name: "Ada",
    email: "ada@example.com",
    image: null,
    role: "user" as const,
    banned: false,
  },
  session: { id: "s1", token: "t", expiresAt: new Date() },
};

const renderForm = () =>
  renderWithQuery(
    <AuthContext value={auth}>
      <EmailSettingsForm />
    </AuthContext>
  );

const CURRENT_CODE = "Code from your current email";

/** Step 1 filled in and submitted, ending on the "enter the second code" screen. */
const reachConfirmStep = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(CURRENT_CODE), "123456");
  await user.type(screen.getByLabelText("New email"), "new@example.com");
  await user.click(screen.getByRole("button", { name: "Update email" }));
  await screen.findByText("new@example.com", { selector: "strong" });
  return user;
};

beforeEach(() => {
  for (const fn of [sendCode, requestChange, confirmChange]) {
    fn.mockReset();
    fn.mockResolvedValue({});
  }
  vi.mocked(toast.add).mockClear();
  router.refresh.mockClear();
});

describe("EmailSettingsForm: step 1 (prove you own the current address)", () => {
  it("shows the current address as read-only", () => {
    renderForm();
    expect(screen.getByLabelText("Current email")).toBeDisabled();
    expect(screen.getByLabelText("Current email")).toHaveValue(
      "ada@example.com"
    );
  });

  it("'Send code' emails the current address and confirms with a toast", async () => {
    renderForm();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() => expect(sendCode).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(toast.add).toHaveBeenCalledWith(
        expect.objectContaining({ type: "success" })
      )
    );
  });

  it("'Send code' surfaces a server error as a toast", async () => {
    sendCode.mockResolvedValue({ serverError: "Too many requests." });
    renderForm();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() =>
      expect(toast.add).toHaveBeenCalledWith({
        type: "error",
        description: "Too many requests.",
      })
    );
  });

  it("validates before calling the server", async () => {
    const { container } = renderForm();
    fireEvent.submit(getForm(container));
    expect(
      await screen.findByText("Enter the 6 digit code")
    ).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(requestChange).not.toHaveBeenCalled();
  });

  it("stays on step 1 and shows the error when the server rejects the code", async () => {
    requestChange.mockResolvedValue({ serverError: "Invalid code." });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(CURRENT_CODE), "123456");
    await user.type(screen.getByLabelText("New email"), "new@example.com");
    await user.click(screen.getByRole("button", { name: "Update email" }));
    expect(await screen.findByText("Invalid code.")).toBeInTheDocument();
    expect(screen.getByLabelText("New email")).toBeInTheDocument(); // still step 1
  });
});

describe("EmailSettingsForm: step 2 (confirm with the code sent to the new address)", () => {
  it("moves on after a successful request, sending both values", async () => {
    renderForm();
    await reachConfirmStep();
    expect(requestChange).toHaveBeenCalledWith({
      newEmail: "new@example.com",
      otp: "123456",
    });
    expect(
      screen.getByLabelText("Code sent to new@example.com")
    ).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("'Back' returns to step 1", async () => {
    renderForm();
    const user = await reachConfirmStep();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("New email")).toBeInTheDocument();
  });

  it("confirms the change: toast, refresh, and the form resets to step 1", async () => {
    renderForm();
    const user = await reachConfirmStep();
    await user.type(
      screen.getByLabelText("Code sent to new@example.com"),
      "654321"
    );
    await user.click(screen.getByRole("button", { name: "Confirm new email" }));
    await waitFor(() =>
      expect(confirmChange).toHaveBeenCalledWith({
        newEmail: "new@example.com",
        otp: "654321",
      })
    );
    await waitFor(() =>
      expect(toast.add).toHaveBeenCalledWith({
        type: "success",
        description: "Email address updated.",
      })
    );
    expect(router.refresh).toHaveBeenCalled();
    const newEmail = await screen.findByLabelText("New email");
    expect(newEmail).toHaveValue(""); // reset
  });

  it("stays on step 2, with no success toast, when the second code is wrong", async () => {
    confirmChange.mockResolvedValue({ serverError: "Invalid code." });
    renderForm();
    const user = await reachConfirmStep();
    await user.type(
      screen.getByLabelText("Code sent to new@example.com"),
      "000000"
    );
    await user.click(screen.getByRole("button", { name: "Confirm new email" }));
    expect(await screen.findByText("Invalid code.")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Code sent to new@example.com")
    ).toBeInTheDocument();
    expect(toast.add).not.toHaveBeenCalledWith(
      expect.objectContaining({ description: "Email address updated." })
    );
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
