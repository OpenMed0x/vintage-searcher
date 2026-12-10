import { expect, test } from "@playwright/test";

test.describe("wine detail", () => {
  test("shows the tasting note, score and structured data", async ({ page }) => {
    await page.goto("/wines/sassicaia-2019");

    await expect(page.locator("#main h1").first()).toContainText("Sassicaia");
    await expect(page.getByRole("heading", { name: "Tasting note", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "At a glance" })).toBeVisible();

    const note = await page.locator(".detail-section").first().innerText();
    expect(note.length).toBeGreaterThan(120);

    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(jsonLd);
    expect(data["@type"]).toBe("Product");
    expect(data.name).toContain("Sassicaia");
  });

  test("unknown wine ids render the 404 page, not a crash", async ({ page }) => {
    const response = await page.goto("/wines/not-a-real-wine");

    // Next can commit a 200 while streaming before notFound() renders, so the
    // rendered 404 page is the reliable assertion.
    expect([200, 404]).toContain(response.status());
    await expect(page.getByRole("heading", { name: /cannot find that page/i })).toBeVisible();
  });

  test("wine index lists reviewed bottles", async ({ page }) => {
    await page.goto("/wines");

    await expect(page.locator(".wine-card").first()).toBeVisible();
    const count = await page.locator(".wine-card").count();
    expect(count).toBeGreaterThan(5);
  });

  test("saving a wine while signed out asks for an account", async ({ page }) => {
    await page.goto("/wines/sassicaia-2019");

    const save = page.getByRole("button", { name: /加入我的酒窖/ });
    await expect(save).toBeVisible();
    await save.click();

    await expect(page.locator(".save-message")).toContainText("需要登录");
    await expect(page.locator(".save-message").getByRole("link", { name: "登录" })).toBeVisible();
  });
});
