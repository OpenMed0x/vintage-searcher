import { getExploreData, getLocalWines } from "@/lib/wine-api";
import { vintages } from "@/lib/local-data";
import { articleUrl, getFeedArticles } from "@/lib/feed";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default async function sitemap() {
  const { regions } = await getExploreData();
  const wines = getLocalWines();
  const articles = await getFeedArticles(40);

  const staticRoutes = [
    "",
    "/search",
    "/wines",
    "/vintages",
    "/regions",
    "/articles",
    "/learn",
    "/maps",
    "/encyclopedia",
    "/membership",
    "/sommelier",
  ].map((path) => ({
    url: `${BASE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.7,
  }));

  const articleRoutes = articles.map((article) => ({
    url: articleUrl(article.slug),
    lastModified: article.date,
    changeFrequency: "monthly",
    priority: 0.65,
  }));

  const wineRoutes = wines.map((wine) => ({
    url: `${BASE_URL}/wines/${wine.id}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const regionRoutes = regions.map((region) => ({
    url: `${BASE_URL}/regions/${region.name.toLowerCase().replace(/\s+/g, "-")}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const vintageRoutes = vintages.map((vintage) => ({
    url: `${BASE_URL}/vintages/${vintage.year}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    ...staticRoutes,
    ...articleRoutes,
    ...wineRoutes,
    ...regionRoutes,
    ...vintageRoutes,
  ];
}
