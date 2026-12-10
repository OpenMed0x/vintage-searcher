import { clientKey, rateLimitRequest } from "@/lib/rate-limit";
import { reportError, reportVital } from "@/lib/monitor";

export const dynamic = "force-dynamic";

// Vitals are best-effort telemetry: a burst must never turn into a 429 the page
// has to handle. Errors are capped harder because a render loop can otherwise
// flood the log.
const VITAL_LIMIT = 600;
const ERROR_LIMIT = 60;
const WINDOW_MS = 60_000;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (body.type === "vital") {
    const limit = await rateLimitRequest(clientKey(request, "vital"), VITAL_LIMIT, WINDOW_MS);
    if (!limit.ok) return new Response(null, { status: 204 });
    await reportVital(body.metric ?? {});
    return new Response(null, { status: 204 });
  }

  if (body.type === "error") {
    const limit = await rateLimitRequest(clientKey(request, "error"), ERROR_LIMIT, WINDOW_MS);
    if (!limit.ok) return new Response(null, { status: 204 });

    const error = new Error(String(body.message || "client error"));
    error.name = String(body.name || "ClientError");
    await reportError(error, {
      scope: "page",
      path: typeof body.path === "string" ? body.path.slice(0, 160) : undefined,
      digest: typeof body.digest === "string" ? body.digest : undefined,
    });
    return new Response(null, { status: 204 });
  }

  return Response.json({ error: "Unknown report type." }, { status: 400 });
}
