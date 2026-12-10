import { expect, test } from "@playwright/test";

/**
 * Guards the pre-commercial hardening pass:
 * - editorial surfaces stay out of search results,
 * - the site's own images are served first-party,
 * - the language switcher only offers locales that ship real translations.
 */

test("robots.txt keeps staff and session surfaces out of the index", async ({
  request,
}) => {
  const response = await request.get("/robots.txt");
  expect(response.ok()).toBeTruthy();
  const body = await response.text();

  for (const path of ["/studio", "/account", "/saved", "/notes", "/api/"]) {
    expect(body).toContain(path);
  }
});

test("the editorial studio answers with a noindex header", async ({ request }) => {
  const response = await request.get("/studio");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
});

test("the home page loads its imagery from this origin", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();

  const sources = await page.$$eval("img", (nodes) =>
    nodes.map((node) => decodeURIComponent(node.getAttribute("src") || "")),
  );

  const hotlinked = sources.filter((src) => src.includes("images.unsplash.com"));
  expect(hotlinked).toEqual([]);
  // next/image rewrites local assets through /_next/image?url=…, so the check
  // is on the decoded path rather than the raw attribute.
  expect(sources.some((src) => src.includes("/images/wines/"))).toBeTruthy();
});

test("the switch between languages keeps the page usable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /change language/i }).click();

  await expect(page.getByRole("option", { name: "中文" })).toBeVisible();
  await page.getByRole("option", { name: "中文" }).click();

  // The home hero is translated, so a Chinese visitor sees Chinese headings.
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByText("搜索全世界的")).toBeVisible();
});

test("the error log is staff-only and does not leak into the index", async ({ request }) => {
  const page = await request.get("/studio/errors");
  expect(page.ok()).toBeTruthy();
  expect(page.headers()["x-robots-tag"]).toContain("noindex");
  // The panel renders without a token; the data does not.
  const body = await page.text();
  expect(body).toContain("What is actually breaking");
  expect(body).not.toContain("undefined is not a function");
});

test("the error API refuses callers without the studio token", async ({ request }) => {
  const anonymous = await request.get("/api/errors");
  // Configured locally -> 401; unconfigured -> 503. Both mean "no data".
  expect([401, 503]).toContain(anonymous.status());

  const wrongToken = await request.get("/api/errors", {
    headers: { "x-studio-token": "definitely-not-the-token" },
  });
  expect([401, 503]).toContain(wrongToken.status());
  expect(await wrongToken.json()).not.toHaveProperty("groups");
});
