import { expect, test } from "@playwright/test";

test.describe("platform", () => {
  test("manifest is served and declares installable metadata", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest");
    expect(response.status()).toBe(200);

    const manifest = await response.json();
    expect(manifest.name).toContain("Vintage Searcher");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#840976");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });

  test("service worker is served uncached so updates land", async ({ request }) => {
    const response = await request.get("/sw.js");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-cache");
    expect(await response.text()).toContain("addEventListener(\"fetch\"");
  });

  test("icons resolve", async ({ request }) => {
    for (const size of [192, 512]) {
      const response = await request.get(`/icons/icon-${size}.png`);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("image/png");
    }
  });

  test("security headers are present", async ({ request }) => {
    const response = await request.get("/");
    const headers = response.headers();

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("search API returns results and rate-limit headers", async ({ request }) => {
    const response = await request.get("/api/search?q=barolo&limit=2");
    expect(response.status()).toBe(200);
    expect(response.headers()["x-ratelimit-remaining"]).toBeDefined();

    const body = await response.json();
    expect(Array.isArray(body.wines)).toBe(true);
    expect(body.wines.length).toBeGreaterThan(0);
    expect(body.wines.length).toBeLessThanOrEqual(2);
  });

  test("suggest API filters by keyword", async ({ request }) => {
    const response = await request.get("/api/suggest?q=sassicaia");
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items[0].label).toMatch(/Sassicaia/i);
    expect(body.items[0].id).toBeTruthy();
  });

  test("sommelier endpoint reports its engine", async ({ request }) => {
    const response = await request.get("/api/sommelier");
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.engine).toBe("ollama");
    expect(typeof body.available).toBe("boolean");
    expect(body.model).toBeTruthy();
  });

  test("sommelier rejects a malformed body", async ({ request }) => {
    const response = await request.post("/api/sommelier", {
      data: { messages: [] },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error).toBeTruthy();
  });

  test("sitemap and robots expose the crawlable routes", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain("/wines");
    expect(xml).toContain("/articles");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Sitemap");
  });

  test("RSS feed is valid and carries articles", async ({ request }) => {
    const response = await request.get("/feed.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/rss+xml");

    const xml = await response.text();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<rss version=\"2.0\"");
    expect(xml).toContain("<channel>");
    expect((xml.match(/<item>/g) || []).length).toBeGreaterThan(0);
    expect(xml).toContain("<link>");
  });

  test("page titles carry the site name exactly once", async ({ page }) => {
    for (const path of ["/", "/search", "/wines", "/wines/sassicaia-2019", "/privacy"]) {
      await page.goto(path);
      const title = await page.title();
      expect(title, path).toContain("Vintage Searcher");
      expect((title.match(/Vintage Searcher/g) || []).length, path).toBe(1);
    }
  });

  test("legal pages resolve instead of 404ing", async ({ request }) => {
    for (const path of ["/privacy", "/cookies", "/terms"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
    }
  });
});
