import { expect, test } from "@playwright/test";

import { signUpAndSignIn } from "./helpers/auth";

/** A 1x1 PNG; the server re-encodes it to its own size and format. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
  "base64"
);

// Needs S3-compatible storage (`pnpm docker:up`, or the CI service container).
test("upload a profile picture, then remove it", async ({ page }) => {
  await signUpAndSignIn(page);
  await page.goto("/dashboard/settings/account");
  const picture = page.locator('main img[src^="/api/avatars/"]').first();
  const remove = page.getByRole("button", { name: "Remove", exact: true });

  await test.step("upload", async () => {
    await page.locator("#avatar").setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: PNG,
    });
    await expect(page.getByText("Profile picture updated.")).toBeVisible();
  });

  await test.step("the app serves the stored image", async () => {
    await page.reload();
    await expect(picture).toBeVisible();
    const response = await page.request.get(
      (await picture.getAttribute("src")) ?? ""
    );
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/webp");
  });

  await test.step("remove", async () => {
    await remove.click();
    await expect(page.getByText("Profile picture removed.")).toBeVisible();
    await expect(remove).toBeHidden();
    await expect(picture).toBeHidden();
  });
});
