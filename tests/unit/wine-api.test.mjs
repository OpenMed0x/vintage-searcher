import assert from "node:assert/strict";
import { test } from "node:test";

import { searchWines, getWine, getExploreData, getHomeData } from "../../lib/wine-api.js";

test("keyword search matches the parent zone, not just the sub-region", async () => {
  const { wines } = await searchWines({ q: "bordeaux", limit: 50 });

  assert.ok(wines.length >= 4, `expected Bordeaux wines, got ${wines.length}`);
  for (const wine of wines) {
    const haystack = `${wine.region} ${wine.country}`.toLowerCase();
    assert.ok(
      haystack.includes("margaux") ||
        haystack.includes("pauillac") ||
        haystack.includes("saint-estèphe") ||
        haystack.includes("sauternes") ||
        haystack.includes("bordeaux"),
      `${wine.name} should belong to Bordeaux (${wine.region})`,
    );
  }
});

test("type filter only returns that type", async () => {
  const { wines } = await searchWines({ type: "White", limit: 50 });

  assert.ok(wines.length > 0);
  assert.ok(wines.every((wine) => wine.type === "White"));
});

test("grape filter is exact", async () => {
  const { wines } = await searchWines({ grape: "Nebbiolo", limit: 50 });

  assert.ok(wines.length >= 2);
  assert.ok(wines.every((wine) => wine.grapes.includes("Nebbiolo")));
});

test("minScore drops wines below the threshold", async () => {
  const { wines } = await searchWines({ minScore: 19, limit: 50 });

  assert.ok(wines.length > 0);
  assert.ok(wines.every((wine) => wine.score >= 19));
});

test("multi-word query requires every token to match", async () => {
  const { wines } = await searchWines({ q: "barolo nebbiolo", limit: 50 });

  assert.ok(wines.length > 0);
  assert.ok(wines.every((wine) => wine.grapes.includes("Nebbiolo")));
});

test("sort=score returns descending scores", async () => {
  const { wines } = await searchWines({ sort: "score", limit: 50 });

  const scores = wines.map((wine) => wine.score);
  const sorted = [...scores].sort((a, b) => b - a);
  assert.deepEqual(scores, sorted);
});

test("sort=price puts the cheapest first", async () => {
  const { wines } = await searchWines({ sort: "price", limit: 50 });

  const prices = wines.map((wine) => wine.price?.min ?? Infinity);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test("limit and offset paginate without overlap", async () => {
  const first = await searchWines({ limit: 3, offset: 0 });
  const second = await searchWines({ limit: 3, offset: 3 });

  assert.equal(first.wines.length, 3);
  const firstIds = new Set(first.wines.map((wine) => wine.id));
  for (const wine of second.wines) {
    assert.ok(!firstIds.has(wine.id), `${wine.id} appeared on both pages`);
  }
});

test("getWine returns a full record and null for unknown ids", async () => {
  const wine = await getWine("sassicaia-2019");
  assert.equal(wine.name, "Sassicaia");
  assert.ok(wine.tastingNote.length > 40);
  assert.equal(typeof wine.score, "number");

  assert.equal(await getWine("does-not-exist"), null);
});

test("explore and home data keep the expected shape", async () => {
  const explore = await getExploreData();
  assert.ok(explore.regions.length > 0);
  assert.ok(explore.grapes.length > 0);
  assert.ok(explore.vintages.length > 0);

  const home = await getHomeData();
  assert.ok(home.featured.length > 0);
  assert.ok(home.wineOfTheWeek?.wine?.name);
  assert.ok(home.wineOfTheWeek?.headline);
  assert.ok(home.articles.length > 0);
});
