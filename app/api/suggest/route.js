import { searchWines } from "@/lib/wine-api";
import { wineTitleWithVintage } from "@/lib/display";
import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";

export async function GET(request) {
  const limit = await rateLimitRequest(clientKey(request, "suggest"), 90, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim() || "";

  if (!q) return Response.json({ items: [] });

  const { wines } = await searchWines({ q, limit: 6 });

  return Response.json(
    {
      items: wines.map((wine) => ({
        id: wine.id,
        label: wineTitleWithVintage(wine),
        region: wine.region,
        score: wine.score,
      })),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    },
  );
}
