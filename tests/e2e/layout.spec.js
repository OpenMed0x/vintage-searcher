import { expect, test } from "@playwright/test";

const pages = [
  ["home", "/"],
  ["search with query", "/search?q=bordeaux"],
  ["search filtered", "/search?type=White&sort=score"],
  ["wine detail", "/wines/sassicaia-2019"],
  ["wine index", "/wines"],
  ["regions", "/regions"],
  ["vintages", "/vintages"],
  ["articles", "/articles"],
];

/**
 * Guards the `next/image fill` contract: a fill image must be clipped by a
 * positioned parent. When the parent loses `position: relative` the image
 * escapes and covers the whole viewport, which is invisible in unit tests.
 */
for (const [label, path] of pages) {
  test(`images stay inside their containers: ${label}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();

    const escapes = await page.$$eval("img", (nodes) =>
      nodes
        .filter((node) => {
          const box = node.getBoundingClientRect();
          if (box.width < 4 || box.height < 4) return false;
          const parent = node.parentElement?.getBoundingClientRect();
          if (!parent || parent.width < 4) return false;
          // Allow a token of rounding, then flag anything clearly oversized.
          return box.width > parent.width + 4 || box.height > parent.height + 4;
        })
        .map((node) => `${node.currentSrc?.slice(-40)} ${Math.round(node.getBoundingClientRect().width)}px`),
    );

    expect(escapes).toEqual([]);
  });
}

test("arriving with a query does not open the autocomplete overlay", async ({ page }) => {
  await page.goto("/search?q=bordeaux");
  await expect(page.locator(".result-item").first()).toBeVisible();

  await expect(page.locator(".suggestion-item")).toHaveCount(0);
});
