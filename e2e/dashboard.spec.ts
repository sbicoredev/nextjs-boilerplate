import { expect, test } from "@playwright/test";

import { PASSWORD, signUpAndSignIn } from "./helpers/auth";

/**
 * Behaviors that unit tests can't prove: they need a real browser, a real
 * server and a real session. Each one guards a specific bug that existed.
 */

const THEME_COOKIE = "dashboard-theme";

const setThemeCookie = async (
  page: import("@playwright/test").Page,
  value: string
) => {
  await page.context().addCookies([
    {
      name: THEME_COOKIE,
      value: encodeURIComponent(value),
      url: new URL(page.url()).origin,
    },
  ]);
};
const themeState = (state: unknown) => JSON.stringify({ state, version: 0 });

test.describe("signed-in dashboard", () => {
  test("the notification settings link works (it used to 404)", async ({
    page,
  }) => {
    await signUpAndSignIn(page);
    await page.goto("/dashboard/settings/account");
    await page
      .locator('a[href="/dashboard/settings/notifications"]')
      .first()
      .click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/notifications$/u);
    await expect(page.getByText("404")).toHaveCount(0);
    // The page itself rendered its form, not an error boundary.
    await expect(
      page.getByRole("button", { name: /save|update/iu }).first()
    ).toBeVisible();
  });

  test("the welcome notification created at sign-up shows in the dashboard", async ({
    page,
  }) => {
    await signUpAndSignIn(page);
    await page.goto("/dashboard/notifications");
    await expect(page.getByText(/Welcome to Startline/u).first()).toBeVisible();
  });

  test("changing the password: a wrong current password shows an error and no success toast; the right one succeeds", async ({
    page,
  }) => {
    await signUpAndSignIn(page);
    await page.goto("/dashboard/settings/security");

    const fill = async (current: string, next: string) => {
      await page.getByLabel("Current Password").fill(current);
      await page.getByLabel("New Password").fill(next);
      await page.getByLabel("Confirm Password").fill(next);
      await page.getByRole("button", { name: "Update" }).click();
    };

    // The hook used to toast "Password updated." even when this failed.
    await fill("WrongPassword123!", "NewPassword123!");
    await expect(page.getByText("Request Error")).toBeVisible();
    await expect(page.getByText("Password updated.")).toHaveCount(0);

    await fill(PASSWORD, "NewPassword123!");
    await expect(page.getByText("Password updated.")).toBeVisible();
  });
});

test.describe("dashboard theme cookie", () => {
  for (const [name, value] of [
    ["not JSON", "this is not json"],
    [
      "an unknown font, mode and preset",
      themeState({
        fontPrimary: "comic-sans",
        fontHeading: 7,
        themeMode: "neon",
        themePreset: 42,
      }),
    ],
    ["a null state", themeState(null)],
  ] as const) {
    test(`a corrupted cookie (${name}) does not crash the dashboard`, async ({
      page,
    }) => {
      await signUpAndSignIn(page);
      await setThemeCookie(page, value);
      const response = await page.goto("/dashboard");
      // The layout used to throw on a bad cookie. A 200 and <html lang> are NOT
      // enough: Next's error page satisfies both, so check the real page.
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(/\/dashboard$/u);
      await expect(
        page.getByRole("heading", { name: "Dashboard" })
      ).toBeVisible();
      await expect(page.getByText("Something went wrong")).toHaveCount(0);
    });
  }

  test("an explicit dark mode is server-rendered, whatever the OS prefers", async ({
    page,
  }) => {
    await signUpAndSignIn(page);
    await page.emulateMedia({ colorScheme: "light" });
    await setThemeCookie(page, themeState({ themeMode: "dark" }));
    const html = await (await page.request.get("/dashboard")).text();
    expect(html).toMatch(/<html[^>]*class="dark"/u); // proves the cookie was parsed
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Dashboard" })
    ).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/dark/u);
  });
});

test.describe("system theme follows the OS (and is not overwritten)", () => {
  test("light OS: stays light (the server used to render dark for 'system')", async ({
    page,
  }) => {
    await signUpAndSignIn(page);
    await page.emulateMedia({ colorScheme: "light" });
    await setThemeCookie(page, themeState({ themeMode: "system" }));
    await page.goto("/dashboard");
    await expect(page.locator("html")).not.toHaveClass(/dark/u);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  });

  test("dark OS: dark on first paint (inline head script passes the CSP), then follows OS changes live", async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/content security policy/iu.test(m.text())) {
        violations.push(m.text());
      }
    });
    await signUpAndSignIn(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await setThemeCookie(page, themeState({ themeMode: "system" }));
    await page.goto("/dashboard");
    await expect(page.locator("html")).toHaveClass(/dark/u);

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/dark/u);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/u);

    // "System" must still be the saved choice: following the OS must not
    // rewrite the cookie to a fixed mode.
    const cookie = (await page.context().cookies()).find(
      (c) => c.name === THEME_COOKIE
    );
    expect(decodeURIComponent(cookie?.value ?? "")).toContain('"system"');
    expect(violations).toEqual([]);
  });
});
