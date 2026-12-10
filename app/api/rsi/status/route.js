import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { fetchState, rsiConfigured } from "@/lib/rsi/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public read of the evolution ledger. Prompts and scores are not secrets; the
// admin secret is never returned, only whether it is configured.
export async function GET(request) {
  const limited = await rateLimitRequest(clientKey(request, "rsi-status"), 60, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  try {
    const state = await fetchState();
    return NextResponse.json(
      {
        configured: rsiConfigured(),
        active: state?.active ?? null,
        versions: state?.versions ?? [],
        runs: state?.runs ?? [],
        memory: state?.memory ?? [],
        counts: state?.counts ?? { trainCases: 0, heldoutCases: 0, feedback: 0, memory: 0 },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "无法读取进化状态", code: error?.code ?? "RSI_STATUS_FAILED" },
      { status: 502 },
    );
  }
}
