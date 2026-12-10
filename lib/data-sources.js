/**
 * Where the wine data on this site comes from.
 *
 * Kept in code rather than a CMS page because the licence position has to be
 * visible next to the data it covers: if a source cannot be used commercially,
 * the product must say so before anyone pays for access.
 */

export const DATA_SOURCES = [
  {
    id: "curated",
    name: "Vintage Searcher curated dataset",
    usedFor:
      "The fallback catalogue: 24 wines, 16 regions, 14 varieties, 12 vintages and the tasting notes written by our own panel.",
    licence: "Own work. All rights reserved; not licensed for redistribution.",
    status: "live",
    url: null,
  },
  {
    id: "wineapi",
    name: "WineAPI",
    usedFor:
      "Live wine search, producer details, price records and food pairings, when an API key is configured.",
    licence:
      "Third-party service. The free tier is limited to 100 requests per day; commercial use, caching and redistribution must be confirmed against their terms before launch.",
    status: process.env.WINEAPI_KEY ? "live" : "not-configured",
    url: "https://wineapi.io/",
  },
  {
    id: "unsplash",
    name: "Unsplash",
    usedFor: "Photography used in article and region headers.",
    licence:
      "Unsplash License: free for commercial use, attribution appreciated but not required. Identifiable people and trademarks are not licensed for endorsement.",
    status: "live",
    url: "https://unsplash.com/license",
  },
];

export function sourceStatusLabel(status) {
  if (status === "live") return "In use";
  if (status === "not-configured") return "Not configured";
  return status;
}
