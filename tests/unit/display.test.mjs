import assert from "node:assert/strict";
import { test } from "node:test";

import { wineTitle, wineTitleWithVintage } from "../../lib/display.js";

test("combines producer and name when they differ", () => {
  assert.equal(
    wineTitle({ winery: "Gaja", name: "Barbaresco" }),
    "Gaja Barbaresco",
  );
});

test("does not repeat a producer that the name already starts with", () => {
  assert.equal(
    wineTitle({ winery: "Château d'Yquem", name: "Château d'Yquem" }),
    "Château d'Yquem",
  );
  assert.equal(
    wineTitle({
      winery: "Château Cos d'Estournel",
      name: "Château Cos d'Estournel",
    }),
    "Château Cos d'Estournel",
  );
});

test("accent folding still detects the prefix", () => {
  assert.equal(
    wineTitle({ winery: "Chateau Margaux", name: "Château Margaux Pavillon Rouge" }),
    "Château Margaux Pavillon Rouge",
  );
});

test("handles missing fields", () => {
  assert.equal(wineTitle({ winery: "", name: "Barolo" }), "Barolo");
  assert.equal(wineTitle({ winery: "Krug", name: "" }), "Krug");
  assert.equal(wineTitle(null), "");
});

test("appends the vintage only when there is one", () => {
  assert.equal(
    wineTitleWithVintage({ winery: "Krug", name: "Grande Cuvée", vintage: 2019 }),
    "Krug Grande Cuvée 2019",
  );
  assert.equal(wineTitleWithVintage({ winery: "Krug", name: "Grande Cuvée" }), "Krug Grande Cuvée");
});
