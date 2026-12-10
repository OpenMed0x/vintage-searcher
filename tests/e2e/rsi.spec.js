import { test, expect } from "@playwright/test";

// The loop can run in two states: unconfigured (fresh clone, no RSI_ADMIN_SECRET)
// and configured (someone set the secret locally). The guardrails are the same in
// both, only the refusal code differs — 503 when the feature is off, 401 when it
// is on but the caller has no token. Asserting one of them hard-codes the
// developer's .env, which is how this spec broke the first time it met a
// configured machine.

let configured = false;

test.beforeAll(async ({ request }) => {
  const response = await request.get("/api/rsi/status");
  expect(response.status()).toBe(200);
  configured = Boolean((await response.json()).configured);
});

function expectRefused(response) {
  expect([401, 503]).toContain(response.status());
}

test.describe("self-improvement guardrails", () => {
  test("panel renders the ledger", async ({ page }) => {
    await page.goto("/studio/rsi");

    await expect(page.getByRole("heading", { name: /improves itself/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Trajectory" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Versions" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Generations" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Run generation/i })).toBeDisabled();
  });

  test("panel states truthfully whether the loop is enabled", async ({ page }) => {
    await page.goto("/studio/rsi");
    const callout = page.locator(".rsi-callout").first();
    if (configured) {
      await expect(callout).toHaveCount(0);
      await expect(page.getByText("Admin token")).toBeVisible();
    } else {
      await expect(page.getByText("Not enabled.")).toBeVisible();
    }
  });

  test("the panel reports the seeded baseline and case counts", async ({ page }) => {
    await page.goto("/studio/rsi");
    await expect(page.locator(".rsi-stats")).toContainText("Serving");
    await expect(page.locator(".rsi-stats")).toContainText("Train score");
    await expect(page.locator(".rsi-stats")).toContainText("Held-out score");
    await expect(page.locator(".rsi-stats")).toContainText("cases never shown to reflections");
  });

  test("status endpoint is readable without a token", async ({ request }) => {
    const response = await request.get("/api/rsi/status");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body.versions)).toBe(true);
    expect(body.counts.trainCases).toBeGreaterThanOrEqual(8);
    expect(body.counts.heldoutCases).toBeGreaterThanOrEqual(4);
    // The active policy text is never part of the public state.
    expect(JSON.stringify(body.versions)).not.toContain("POLICY");
  });

  test("evolution is refused without an admin token", async ({ request }) => {
    const response = await request.post("/api/rsi/run", { data: { sample: "default" } });
    expectRefused(response);
  });

  test("rollback is refused without an admin token", async ({ request }) => {
    const response = await request.post("/api/rsi/rollback", { data: { version: 1 } });
    expectRefused(response);
  });

  test("policy text is refused without an admin token", async ({ request }) => {
    const response = await request.get("/api/rsi/version?version=1");
    expectRefused(response);
  });

  test("sandbox preview is refused without an admin token", async ({ request }) => {
    const response = await request.post("/api/rsi/preview", { data: { question: "推荐一款红酒" } });
    expectRefused(response);
  });

  test("a wrong token never authorises a generation", async ({ request }) => {
    const response = await request.post("/api/rsi/run", {
      headers: { "x-rsi-token": "not-the-token" },
      data: { sample: "default" },
    });
    expectRefused(response);
  });

  test("feedback rejects nonsense while staying usable without keys", async ({ request }) => {
    const bad = await request.post("/api/rsi/feedback", { data: { question: "q", rating: 5 } });
    expect(bad.status()).toBe(400);

    const empty = await request.post("/api/rsi/feedback", { data: { question: "", rating: 1 } });
    expect(empty.status()).toBe(400);
  });

  test("the runway is linked from the editorial studio", async ({ page }) => {
    await page.goto("/studio");
    await expect(page.getByRole("link", { name: /Recursive self-improvement/i })).toHaveAttribute(
      "href",
      "/studio/rsi",
    );
  });
});
