import {
  localWines,
  regions,
  grapes,
  countries,
  vintages,
  articles,
  wineOfTheWeek,
} from "./local-data.js";

const API_BASE = "https://api.wineapi.io";
const API_KEY = process.env.WINEAPI_KEY;
const CACHE_TTL = 1000 * 60 * 30; // 30 minutes
const cache = new Map();

export const hasLiveApi = Boolean(API_KEY);

function scoreFromRating(rating) {
  if (rating == null) return null;
  const n = Number(rating);
  if (!Number.isFinite(n)) return null;
  // Community ratings are usually 1–5; map them onto the 20-point scale.
  return n <= 5 ? Math.round(n * 3.6 * 10) / 10 : n;
}

function score100FromRating(rating) {
  if (rating == null) return null;
  const n = Number(rating);
  if (!Number.isFinite(n)) return null;
  return n <= 5 ? Math.round(n * 20) : Math.round(n);
}

function normaliseWine(w) {
  const rating = w.averageRating ?? null;
  return {
    id: w.id,
    name: w.name || "Unnamed wine",
    designation: w.name || "",
    winery: w.winery?.name || w.winery || "Unknown producer",
    vintage: w.vintage ?? null,
    type: w.type || "Wine",
    region: w.region?.name || w.region || "",
    country: w.region?.country || w.country || "",
    grapes: (w.grapes || []).map((g) =>
      typeof g === "string" ? g : g.name
    ),
    score: scoreFromRating(rating),
    score100: score100FromRating(rating),
    ratingsCount: w.ratingsCount ?? null,
    reviewer: "WineAPI community",
    reviewDate: null,
    body: w.body || null,
    acidity: null,
    drinkFrom: null,
    drinkTo: null,
    price: w.priceRange?.min
      ? {
          min: w.priceRange.min,
          max: w.priceRange.max,
          currency: w.priceRange.currency || "USD",
        }
      : null,
    pairings: (w.pairings || []).map((p) => p.food).filter(Boolean),
    image: w.imageUrl || null,
    tastingNote: w.description || "",
    scores: (w.scores || []).map((s) => ({
      score: s.score,
      text: s.scoreText,
      reviewer: s.reviewer,
      date: s.reviewDate,
    })),
    prices: w.prices || [],
    source: "live",
  };
}

async function cachedFetch(key, fetcher) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  const value = await fetcher();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function apiFetch(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "X-API-Key": API_KEY, Accept: "application/json" },
    next: { revalidate: 1800 },
  });

  if (!res.ok) throw new Error(`WineAPI ${res.status}`);
  return res.json();
}

const ZONE_BY_REGION = {
  Margaux: "Bordeaux",
  Pauillac: "Bordeaux",
  "Saint-Estèphe": "Bordeaux",
  Sauternes: "Bordeaux",
  "South Australia": "Barossa",
};

function sortWines(wines, sort) {
  const list = [...wines];
  if (sort === "score") list.sort((a, b) => (b.score || 0) - (a.score || 0));
  else if (sort === "vintage") list.sort((a, b) => (b.vintage || 0) - (a.vintage || 0));
  else if (sort === "price")
    list.sort((a, b) => (a.price?.min ?? Infinity) - (b.price?.min ?? Infinity));
  else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function matchesLocal(wine, filters) {
  const { q, type, country, region, vintage, grape, minScore } = filters;

  if (q) {
    const haystack = [
      wine.name,
      wine.designation,
      wine.winery,
      wine.region,
      ZONE_BY_REGION[wine.region] || "",
      wine.country,
      wine.type,
      ...wine.grapes,
    ]
      .join(" ")
      .toLowerCase();
    if (!q.toLowerCase().split(/\s+/).every((t) => haystack.includes(t)))
      return false;
  }
  if (type && wine.type.toLowerCase() !== type.toLowerCase()) return false;
  if (country && wine.country !== country) return false;
  if (
    region &&
    wine.region !== region &&
    (ZONE_BY_REGION[wine.region] || "") !== region
  )
    return false;
  if (vintage && String(wine.vintage) !== String(vintage)) return false;
  if (grape && !wine.grapes.includes(grape)) return false;
  if (minScore && (wine.score ?? 0) < Number(minScore)) return false;

  return true;
}

/**
 * Search wines. Uses the live API when a key is configured, with a graceful
 * fallback to the curated dataset on any failure.
 */
export async function searchWines(filters = {}) {
  const { q = "", limit = 20, offset = 0, sort = "relevance", ...rest } = filters;

  if (hasLiveApi) {
    try {
      const cacheKey = `search:${q}:${limit}:${offset}`;
      const data = await cachedFetch(cacheKey, () =>
        apiFetch(
          `/wines/search?q=${encodeURIComponent(q || "wine")}&limit=${Math.min(limit + offset, 100)}&offset=0`
        )
      );
      let wines = (data.results || []).map(normaliseWine);

      // The upstream search only accepts a keyword, so refine locally.
      wines = wines.filter((w) => matchesLocal(w, rest));
      wines = sortWines(wines, sort).slice(offset, offset + limit);

      if (wines.length) return { wines, total: data.total || wines.length, source: "live" };
    } catch (error) {
      console.warn("WineAPI unavailable, using local dataset:", error.message);
    }
  }

  const wines = sortWines(
    localWines.filter((w) => matchesLocal(w, { q, ...rest })),
    sort,
  ).slice(offset, offset + limit);

  return { wines, total: wines.length, source: "local" };
}

export async function getWine(id) {
  if (hasLiveApi && /^[0-9a-f-]{36}$/i.test(id)) {
    try {
      const data = await cachedFetch(`wine:${id}`, () =>
        apiFetch(`/wines/${id}`)
      );
      return { ...normaliseWine(data), source: "live" };
    } catch (error) {
      console.warn("WineAPI detail unavailable:", error.message);
    }
  }

  const wine = localWines.find((w) => w.id === id);
  return wine ? { ...wine, source: "local" } : null;
}

export async function getHomeData() {
  return {
    featured: localWines.slice(0, 5),
    recent: localWines.slice(5, 11),
    topRated: [...localWines].sort((a, b) => b.score - a.score).slice(0, 6),
    articles,
    wineOfTheWeek,
    regions,
    vintages: vintages.slice(0, 12),
    source: hasLiveApi ? "live-configured" : "local",
  };
}

export async function getExploreData() {
  return { regions, grapes, countries, vintages, source: hasLiveApi ? "live-configured" : "local" };
}

export function getLocalWines() {
  return localWines;
}
