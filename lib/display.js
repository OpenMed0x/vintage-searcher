/**
 * Wine naming helpers.
 *
 * Producers and wine names overlap often — "Château d'Yquem" is both the
 * producer and the wine — so naive `${winery} ${name}` concatenation produces
 * "Château d'Yquem Château d'Yquem". These helpers keep titles readable
 * everywhere the site prints a wine.
 */

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function fold(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Full display title without the vintage. */
export function wineTitle(wine) {
  if (!wine) return "";
  const winery = clean(wine.winery);
  const name = clean(wine.name || wine.designation);

  if (!winery) return name;
  if (!name) return winery;
  if (fold(name).startsWith(fold(winery))) return name;

  return `${winery} ${name}`;
}

/** Display title with the vintage appended when known. */
export function wineTitleWithVintage(wine) {
  if (!wine) return "";
  const title = wineTitle(wine);
  return wine.vintage ? `${title} ${wine.vintage}` : title;
}

/**
 * Scores are published on a single 100-point scale.
 *
 * The 20-point convention belongs to a specific British publication; printing
 * fractional marks out of 20 invites the site to be read as a copy of it. Records
 * that only carry a 20-point score are converted, records that carry a 100-point
 * score are used as-is.
 */
export const SCORE_BASIS = 100;

export function scoreOutOf100(wine) {
  if (!wine) return null;

  const hundred = Number(wine.score100);
  if (Number.isFinite(hundred) && hundred > 0) return Math.round(hundred);

  const twenty = Number(wine.score);
  if (!Number.isFinite(twenty) || twenty <= 0) return null;

  return Math.round((twenty / 20) * SCORE_BASIS);
}

export function hasScore(wine) {
  return scoreOutOf100(wine) !== null;
}

