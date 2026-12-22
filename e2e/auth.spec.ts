import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { getLatestOtpFor } from "./helpers/mailpit";

/**
 * Submits and checks that the button is disabled while the request is pending.
 * The request is held until the check is done: these actions answer fast (email
 * is sent in the background), so the pending state could otherwise end before
 * Playwright sees it.
 */
async function submitAndExpectPending(page: Page, submitButton: Locator) {
  const url = page.url();
  const held = Promise.withResolvers<void>();
  await page.route(url, async (route) => {
    if (route.request().method() === "POST") {
      await held.promise;
    }
    await route.continue();
  });
  await submitButton.click();
  await expect(submitButton).toBeDisabled();
  held.resolve();
  // Waits for the held handler to finish before removing it.
  await page.unrouteAll({ behavior: "wait" });
}

/**
 * The one end-to-end path the architecture review flagged as needing
 * coverage before anything else: the full auth flow, exercised as a real
 * user would hit it (not against `auth-service.ts` directly), through
 * middleware, the sign-up/verify/sign-in pages, and the dashboard's
 * server-side session gate.
 *
 * Needs Postgres, Mailpit and S3 storage (`pnpm docker:up`). playwright.config.ts starts
 * the built app itself (or reuses a running `pnpm dev`) — see the README.
 */
test("sign up, verify email, sign in, forgot password, reset password and sign out", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = "E2ETestPassword123!";

  await test.step("sign up", async () => {
    await page.goto("/signup");

    const nameInput = page.locator('input[name="name"]');
    const emailInput = page.locator('input[name="email"]');
    const passInput = page.locator('input[name="password"]');
    const confirmPassInput = page.locator('input[name="confirmPassword"]');
    const submitButton = page.locator('button[type="submit"]');

    await nameInput.click();
    await nameInput.fill("E2E Test User");
    await expect(nameInput).toHaveValue("E2E Test User");

    await emailInput.click();
    await emailInput.fill(email);
    await expect(emailInput).toHaveValue(email);

    await passInput.click();
    await passInput.fill(password);
    await expect(passInput).toHaveValue(password);

    await confirmPassInput.click();
    await confirmPassInput.fill(password);
    await expect(confirmPassInput).toHaveValue(password);

    await submitAndExpectPending(page, submitButton);

    await expect(page).toHaveURL("/verify-email");
  });

  await test.step("verify email via the OTP mailpit received", async () => {
    const otpInput = page.locator('[data-slot="input-otp"]');
    const submitButton = page.locator('button[type="submit"]');
    const otp = await getLatestOtpFor(email);

    await otpInput.click();
    await otpInput.fill(otp);
    await expect(otpInput).toHaveValue(otp);

    // No `toBeDisabled()` race here: this request is fast (database only,
    // no mail), so the pending state can end before Playwright polls for it.
    // The assertions after it wait for the real outcome instead.
    await submitButton.click();

    // expect a success message and go to signin page button
    await expect(
      page.getByText("Email verification successfull")
    ).toBeVisible();
    await expect(page.locator('a[role="button"]')).toBeVisible();

    await page.locator('a[role="button"]').click();
    await expect(page).toHaveURL("/signin");
  });

  await test.step("sign in", async () => {
    const emailInput = page.locator('input[name="email"]');
    const passInput = page.locator('input[name="password"]');
    const submitButton = page.locator('button[type="submit"]');

    await emailInput.click();
    await emailInput.fill(email);
    await expect(emailInput).toHaveValue(email);

    await passInput.click();
    await passInput.fill(password);
    await expect(passInput).toHaveValue(password);

    // No `toBeDisabled()` race here: this request is fast (database only,
    // no mail), so the pending state can end before Playwright polls for it.
    // The assertions after it wait for the real outcome instead.
    await submitButton.click();

    await expect(page).toHaveURL("/");
  });

  await test.step("home page renders as the signed-in user", async () => {
    // The home page has two links to the dashboard (the header's "Dashboard"
    // and the hero's "Go To Dashboard"); `exact` pins the header one.
    await expect(
      page.getByRole("button", { name: "Dashboard", exact: true })
    ).toBeVisible();
  });

  await test.step("sign out returns to a public page", async () => {
    await page
      .locator('header button[data-slot="dropdown-menu-trigger"]')
      .click();
    await page
      .locator('[data-slot="dropdown-menu-content"]')
      .getByText("Log out")
      .click();
    await expect(
      page.locator('header a[href="/signin"]').getByText("Get Started")
    ).toBeVisible();
  });

  await test.step("forgot password", async () => {
    await page.goto("/forgot-password");
    const emailInput = page.locator('input[name="email"]');
    const submitButton = page.locator('button[type="submit"]');

    await emailInput.click();
    await emailInput.fill(email);
    await expect(emailInput).toHaveValue(email);

    await submitAndExpectPending(page, submitButton);

    await expect(page).toHaveURL("/reset-password");
  });

  await test.step("reset password", async () => {
    const otpInput = page.locator('[data-slot="input-otp"]');
    const passInput = page.locator('input[name="password"]');
    const confirmPassInput = page.locator('input[name="confirmPassword"]');
    const submitButton = page.locator('button[type="submit"]');

    const otp = await getLatestOtpFor(email);

    await otpInput.click();
    await otpInput.fill(otp);
    await expect(otpInput).toHaveValue(otp);

    await passInput.click();
    await passInput.fill(`${password}-updated`);
    await expect(passInput).toHaveValue(`${password}-updated`);

    await confirmPassInput.click();
    await confirmPassInput.fill(`${password}-updated`);
    await expect(confirmPassInput).toHaveValue(`${password}-updated`);

    // No `toBeDisabled()` race here: this request is fast (database only,
    // no mail), so the pending state can end before Playwright polls for it.
    // The assertions after it wait for the real outcome instead.
    await submitButton.click();

    await expect(page).toHaveURL("/signin");
  });

  await test.step("sign in using updated password", async () => {
    const emailInput = page.locator('input[name="email"]');
    const passInput = page.locator('input[name="password"]');
    const submitButton = page.locator('button[type="submit"]');

    await emailInput.click();
    await emailInput.fill(email);
    await expect(emailInput).toHaveValue(email);

    await passInput.click();
    await passInput.fill(`${password}-updated`);
    await expect(passInput).toHaveValue(`${password}-updated`);

    // No `toBeDisabled()` race here: this request is fast (database only,
    // no mail), so the pending state can end before Playwright polls for it.
    // The assertions after it wait for the real outcome instead.
    await submitButton.click();

    await expect(page).toHaveURL("/");

    await page
      .locator('header button[data-slot="dropdown-menu-trigger"]')
      .click();
    await page
      .locator('[data-slot="dropdown-menu-content"]')
      .getByText("Log out")
      .click();
    await expect(
      page.locator('header a[href="/signin"]').getByText("Get Started")
    ).toBeVisible();
  });
});
