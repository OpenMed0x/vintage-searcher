import { searchWines } from "@/lib/wine-api";
import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";

export async function GET(request) {
  const limit = await rateLimitRequest(clientKey(request, "search"), 120, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const params = new URL(request.url).searchParams;

  const result = await searchWines({
    q: params.get("q") || "",
    type: params.get("type") || "",
    country: params.get("country") || "",
    region: params.get("region") || "",
    vintage: params.get("vintage") || "",
    grape: params.get("grape") || "",
    minScore: params.get("minScore") || "",
    sort: params.get("sort") || "relevance",
    limit: Number(params.get("limit")) || 20,
    offset: Number(params.get("offset")) || 0,
  });

  return Response.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
      "X-RateLimit-Remaining": String(limit.remaining),
    },
  });
}
