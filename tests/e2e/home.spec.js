import { expect, test } from "@playwright/test";

test.describe("homepage", () => {
  test("renders the editorial lead and main sections", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/Vintage Searcher/);
    await expect(page.locator("#main h1").first()).toContainText("Cabernets");

    for (const heading of [
      "Most recent",
      "Explore by year",
      "Serious about wine? Go deeper.",
    ]) {
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }
  });

  test("header navigates to the wine index", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Wine Reviews" }).first().click();
    await expect(page).toHaveURL(/\/wines$/);
  });

  test("home search box hands the query to the search page", async ({ page }) => {
    await page.goto("/");
    const input = page.getByLabel("Search wines");
    await input.fill("barolo");
    await input.press("Enter");

    await expect(page).toHaveURL(/\/search\?q=barolo/);
  });

  test("keyboard users can skip straight to content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
  });
});
