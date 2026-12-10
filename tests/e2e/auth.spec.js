import { expect, test } from "@playwright/test";

test.describe("accounts", () => {
  test("login page renders the email and password form", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.getByPlaceholder("Your password")).toBeVisible();
    await expect(page.getByRole("button", { name: /log in/i })).toBeEnabled();
  });

  test("registration page collects an email before sending a code", async ({ page }) => {
    await page.goto("/register");

    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: /send verification code/i }),
    ).toBeVisible();
  });

  test("password reset page is reachable from login", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: /forgot|reset/i }).first().click();

    await expect(page).toHaveURL(/forgot-password/);
    await expect(page.getByRole("heading", { name: "Reset your password." })).toBeVisible();
  });

  test("cellar, notes and studio are gated while signed out", async ({ page }) => {
    for (const [path, heading] of [
      ["/saved", "Your saved bottles"],
      ["/notes", "Your tasting notes"],
      ["/studio", "Publish to the front page"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    }
  });
});
