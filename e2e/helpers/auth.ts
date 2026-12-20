import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

import { getLatestOtpFor } from "./mailpit";

export const PASSWORD = "E2ETestPassword123!";

/**
 * Creates a fresh account through the real UI (sign up, email OTP from
 * Mailpit, sign in) and leaves the page signed in on `/`.
 */
export async function signUpAndSignIn(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  const submit = page.locator('button[type="submit"]');

  await page.goto("/signup");
  await page.locator('input[name="name"]').fill("E2E User");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="confirmPassword"]').fill(PASSWORD);
  await submit.click();
  await expect(page).toHaveURL("/verify-email");

  const otpInput = page.locator('[data-slot="input-otp"]');
  await otpInput.click();
  await otpInput.fill(await getLatestOtpFor(email));
  await submit.click();
  await expect(page.getByText("Email verification successfull")).toBeVisible();
  await page.locator('a[role="button"]').click();
  await expect(page).toHaveURL("/signin");

  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await submit.click();
  await expect(page).toHaveURL("/");

  return { email, password: PASSWORD };
}
