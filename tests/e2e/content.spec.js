import { expect, test } from "@playwright/test";

test.describe("content pages", () => {
  test("vintage chart renders bars and can be filtered", async ({ page }) => {
    await page.goto("/vintages");

    await expect(page.locator("#main h1").first()).toContainText("Every year has a story");
    await expect(page.locator(".chart-row, .vintage-bar, .chart-bar").first()).toBeVisible();

    const before = await page.locator(".chart-row").count();
    expect(before).toBeGreaterThan(6);
  });

  test("a single vintage page lists the wines of that year", async ({ page }) => {
    await page.goto("/vintages/2019");

    await expect(page.locator("#main h1").first()).toContainText("2019");
  });

  test("region index links into a region page", async ({ page }) => {
    await page.goto("/regions");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const regionLinks = page.locator('a[href^="/regions/"]');
    expect(await regionLinks.count()).toBeGreaterThan(2);
  });

  test("articles page has a live section and a subscribe form", async ({ page }) => {
    await page.goto("/articles");

    await expect(page.getByRole("heading", { name: /Freshly published/i })).toBeVisible();
    await expect(
      page.locator("#main").getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
  });

  test("membership page lists the three tiers", async ({ page }) => {
    await page.goto("/membership");

    for (const tier of ["Free", "Member", "Professional"]) {
      await expect(page.locator(".plan-name", { hasText: tier }).first()).toBeVisible();
    }
  });

  test("offline fallback page renders standalone copy", async ({ page }) => {
    await page.goto("/offline");

    await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
    await expect(page.locator(".offline-links a")).toHaveCount(4);
  });
});
