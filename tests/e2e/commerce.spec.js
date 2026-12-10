import { test, expect } from "@playwright/test";

// These assertions describe the *unconfigured* deployment: no Stripe keys in the
// environment. That is the state a fresh clone runs in, and the one that must
// never show a price the site cannot charge.
test.describe("commerce guardrails", () => {
  test("membership page shows no price while payments are off", async ({ page }) => {
    await page.goto("/membership");

    await expect(page.getByRole("heading", { name: "Go deeper into wine." })).toBeVisible();
    await expect(page.locator(".plan-price.pending")).toHaveCount(2);
    await expect(page.getByText("£9.99")).toHaveCount(0);
    await expect(page.getByText("£24.99")).toHaveCount(0);
    await expect(page.getByText("Payments are not live yet")).toBeVisible();
  });

  test("trial is offered instead of checkout", async ({ page }) => {
    await page.goto("/membership");
    const ctas = page.getByRole("link", { name: "START 14-DAY TRIAL" });
    await expect(ctas).toHaveCount(2);
    await expect(ctas.first()).toHaveAttribute("href", "/account");
  });

  test("checkout endpoint refuses to start an unconfigured payment", async ({ request }) => {
    const response = await request.post("/api/billing/checkout", {
      data: { plan: "member", ownerId: "user_123456", email: "a@b.co" },
    });
    expect(response.status()).toBe(503);
    const body = await response.json();
    expect(body.error).toMatch(/not enabled/i);
  });

  test("webhook rejects unsigned payloads", async ({ request }) => {
    const response = await request.post("/api/billing/webhook", {
      data: { id: "evt_1", type: "checkout.session.completed" },
      headers: { "content-type": "application/json" },
    });
    expect(response.status()).toBe(503);
  });

  test("legal copy tracks what the deployment actually does", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByText(/No payment is taken on this site/)).toBeVisible();

    await page.goto("/terms");
    await expect(page.getByText(/no payment step on this deployment/i)).toBeVisible();
    await expect(page.getByText(/VS score/)).toBeVisible();
  });

  test("data sources page names every source and its licence", async ({ page }) => {
    await page.goto("/data-sources");
    await expect(page.getByRole("heading", { name: "Where the data comes from." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "WineAPI" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Unsplash" })).toBeVisible();
    await expect(page.getByText(/Commercial use, caching and redistribution/i)).toBeVisible();
  });

  test("footer states independence in plain words", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".footer-disclaimer")).toContainText(/Not affiliated/i);
    await expect(page.getByRole("link", { name: "Data sources" }).first()).toBeVisible();
  });

  test("scores are published on the 100-point scale", async ({ page }) => {
    await page.goto("/wines");
    const badges = page.locator(".score-badge");
    await expect(badges.first()).toBeVisible();
    await expect(badges.first()).toContainText("/ 100");
    await expect(page.locator(".score-badge", { hasText: "/ 20" })).toHaveCount(0);
  });
});

test.describe("newsletter endpoints", () => {
  test("a malformed address is refused before anything is stored", async ({ request }) => {
    const response = await request.post("/api/subscribe", {
      data: { email: "not-an-email", locale: "en", source: "test" },
    });
    expect(response.status()).toBe(400);
  });

  test("a confirmation link without a token shows the expired state", async ({ page }) => {
    await page.goto("/newsletter/confirm");
    await expect(page.getByRole("heading", { name: "That link has expired" })).toBeVisible();
  });
});

test.describe("monitoring endpoints", () => {
  test("accepts a web vital payload", async ({ request }) => {
    const response = await request.post("/api/monitor", {
      data: { type: "vital", metric: { name: "LCP", value: 1200, rating: "good" } },
    });
    expect(response.status()).toBe(204);
  });

  test("rejects an unknown report type", async ({ request }) => {
    const response = await request.post("/api/monitor", { data: { type: "nope" } });
    expect(response.status()).toBe(400);
  });
});
