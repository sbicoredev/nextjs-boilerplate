import { expect, test } from "@playwright/test";

/** The shared form components against a real server (no mocks). */

test("sign-in: wrong credentials show the server error in the alert", async ({
  page,
}) => {
  await page.goto("/signin");
  await page.locator('input[name="email"]').fill("nobody@example.com");
  await page.locator('input[name="password"]').fill("WhateverPass123");
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText("Request Error")).toBeVisible();
  await expect(page).toHaveURL(/\/signin/u);
});

test("sign-up: schema errors are shown per field and nothing is submitted", async ({
  page,
}) => {
  await page.goto("/signup");
  const form = page.locator("form");
  await page.locator('input[name="name"]').fill("E2E");
  await page.locator('input[name="email"]').fill("e2e-forms@example.com");
  await page.locator('input[name="password"]').fill("weakpass");
  await page.locator('input[name="confirmPassword"]').fill("different");
  // Skip the browser's own checks so the zod messages are what we see.
  await form.evaluate((f) =>
    f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  await expect(
    page.getByText("Password must include an uppercase letter")
  ).toBeVisible();
  await expect(page.getByText("Passwords don't match")).toBeVisible();
  await expect(page.locator('input[name="confirmPassword"]')).toHaveAttribute(
    "aria-invalid",
    "true"
  );
  await expect(page).toHaveURL(/\/signup/u);
});
