import { articles as localArticles } from "./local-data.js";
import { listPublishedArticles } from "./user-data.js";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const SITE_NAME = "Vintage Searcher";

function fromRow(row, index) {
  const published = row.published_at || row.created_at;
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || "",
    category: row.category || "FEATURE",
    author: row.author || "Vintage Searcher Editorial",
    image: row.image || "",
    date: published ? new Date(published) : new Date(),
    order: index,
  };
}

function fromLocal(article, index) {
  return {
    slug: article.id,
    title: article.title,
    excerpt: article.excerpt || "",
    category: article.category || "FEATURE",
    author: article.author || "Vintage Searcher Editorial",
    image: article.image || "",
    date: new Date(article.date),
    order: index,
  };
}

/**
 * Published articles for the feed and sitemap. Falls back to the curated local
 * set when the cloud database is unreachable, so the feed never goes empty.
 */
export async function getFeedArticles(limit = 40) {
  try {
    const rows = await listPublishedArticles(limit);
    if (rows.length) return rows.map(fromRow);
  } catch {
    /* offline or unauthenticated — use the local set */
  }

  return [...localArticles]
    .map(fromLocal)
    .sort((a, b) => b.date - a.date);
}

export async function getArticleForMeta(slug) {
  try {
    const rows = await listPublishedArticles(40);
    const match = rows.find((row) => row.slug === slug);
    return match ? fromRow(match, 0) : null;
  } catch {
    return null;
  }
}

export function articleUrl(slug) {
  return `${SITE_URL}/articles/${slug}`;
}

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
