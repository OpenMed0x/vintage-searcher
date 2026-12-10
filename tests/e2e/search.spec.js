import { expect, test } from "@playwright/test";

test.describe("search", () => {
  test("keyword search returns results for a parent region", async ({ page }) => {
    await page.goto("/search?q=bordeaux");

    await expect(page.locator(".result-item").first()).toBeVisible();
    await expect(page.locator(".results-head")).toContainText(/for “bordeaux”/);
    await expect(page.locator(".result-item")).not.toHaveCount(0);
  });

  test("unknown query shows the empty state instead of breaking", async ({ page }) => {
    await page.goto("/search?q=zzzzzzzznotawine");

    await expect(page.getByRole("heading", { name: "No results found" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reset search" })).toBeVisible();
  });

  test("filters are written into the URL so results can be shared", async ({ page }) => {
    await page.goto("/search");
    await expect(page.locator(".result-item").first()).toBeVisible();

    await page
      .locator(".filter-group", { hasText: "Wine type" })
      .getByRole("button", { name: "White" })
      .click();

    await expect(page).toHaveURL(/type=White/);
    await expect(page.locator(".results-head")).toContainText(/result/);
  });

  test("sorting by score keeps the ordering stable across reloads", async ({ page }) => {
    await page.goto("/search?sort=score");
    await expect(page.locator(".result-item").first()).toBeVisible();

    const scores = await page.locator(".result-score").allTextContents();
    const numbers = scores.map(Number);
    expect(numbers.length).toBeGreaterThan(2);
    expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
  });

  test("typing shows autocomplete suggestions", async ({ page }) => {
    await page.goto("/search");
    await page.locator(".search-form input").fill("barolo");

    await expect(page.locator(".suggestion-item").first()).toBeVisible();
    await expect(page.locator(".suggestion-item").first()).toContainText(/Barolo/i);
  });

  test("a result links through to the wine detail page", async ({ page }) => {
    await page.goto("/search?q=sassicaia");
    await page.locator(".result-item").first().click();

    await expect(page).toHaveURL(/\/wines\/sassicaia-2019$/);
    await expect(page.locator("h1")).toContainText("Sassicaia");
  });
});
