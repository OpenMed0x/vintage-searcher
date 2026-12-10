import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { activateVersion, rsiConfigured } from "@/lib/rsi/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function tokenMatches(provided) {
  const expected = (process.env.RSI_ADMIN_TOKEN || process.env.RSI_ADMIN_SECRET || "").trim();
  if (!expected) return false;
  const a = Buffer.from(String(provided || ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// Rollback is the escape hatch that makes autonomous promotion acceptable.
// It refuses to activate a version that has never been benchmarked, because
// "we don't know how good it is" is not a reason to put it in front of users.
export async function POST(request) {
  if (!rsiConfigured()) {
    return NextResponse.json({ error: "自进化未启用。", code: "RSI_NOT_CONFIGURED" }, { status: 503 });
  }
  if (!tokenMatches(request.headers.get("x-rsi-token"))) {
    return NextResponse.json({ error: "管理令牌无效。", code: "RSI_UNAUTHORIZED" }, { status: 401 });
  }

  const limited = await rateLimitRequest(clientKey(request, "rsi-rollback"), 10, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const version = Number(body?.version);
  if (!Number.isInteger(version) || version < 1) {
    return NextResponse.json({ error: "需要提供有效的版本号。", code: "RSI_BAD_VERSION" }, { status: 400 });
  }

  try {
    const result = await activateVersion({
      version,
      reason: String(body?.reason || "manual rollback").slice(0, 300),
    });
    return NextResponse.json({ ...result, rollbackTo: version }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "回滚失败", code: error?.code ?? "RSI_ROLLBACK_FAILED" },
      { status: error?.code === "42501" ? 403 : 400 },
    );
  }
}
