import { expect, test } from "@playwright/test";

const pages = [
  ["home", "/"],
  ["search", "/search"],
  ["wine detail", "/wines/sassicaia-2019"],
  ["wine index", "/wines"],
  ["vintages", "/vintages"],
  ["articles", "/articles"],
  ["membership", "/membership"],
  ["login", "/login"],
  ["privacy", "/privacy"],
  ["404", "/this-page-does-not-exist"],
];

for (const [label, path] of pages) {
  test.describe(`accessibility: ${label}`, () => {
    test("has one h1, a main landmark and no unlabelled images", async ({ page }) => {
      await page.goto(path);

      await expect(page.locator("#main h1")).toHaveCount(1);
      await expect(page.locator("main#main")).toHaveCount(1);

      const imagesMissingAlt = await page.$$eval("img", (nodes) =>
        nodes.filter((node) => !node.hasAttribute("alt")).length,
      );
      expect(imagesMissingAlt).toBe(0);
    });

    test("interactive controls all have an accessible name", async ({ page }) => {
      await page.goto(path);

      const anonymous = await page.$$eval("button, a[href]", (nodes) =>
        nodes
          .filter((node) => {
            const name =
              node.getAttribute("aria-label") ||
              node.textContent.trim() ||
              node.getAttribute("title") ||
              "";
            const hidden = node.closest("[aria-hidden='true']");
            const offscreen = !node.getClientRects().length;
            return !name && !hidden && !offscreen;
          })
          .map((node) => node.outerHTML.slice(0, 80)),
      );

      expect(anonymous).toEqual([]);
    });

    test("form inputs are labelled", async ({ page }) => {
      await page.goto(path);

      const unlabelled = await page.$$eval("input, select, textarea", (nodes) =>
        nodes
          .filter((node) => {
            if (node.type === "hidden") return false;
            if (node.getAttribute("aria-label")) return false;
            if (node.getAttribute("aria-labelledby")) return false;
            if (node.id && document.querySelector(`label[for="${node.id}"]`)) return false;
            if (node.closest("label")) return false;
            return true;
          })
          .map((node) => node.outerHTML.slice(0, 80)),
      );

      expect(unlabelled).toEqual([]);
    });
  });
}
