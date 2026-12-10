import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { CANONICAL_SAFETY_HASH, safetyHash } from "@/lib/rsi/genome";
import { fetchVersion, rsiConfigured } from "@/lib/rsi/store";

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

// Policy text is behind the token on purpose: the system prompt is not a secret
// in the cryptographic sense, but publishing it invites prompt-injection
// attempts against a live endpoint.
export async function GET(request) {
  if (!rsiConfigured()) {
    return NextResponse.json({ error: "自进化未启用。", code: "RSI_NOT_CONFIGURED" }, { status: 503 });
  }
  if (!tokenMatches(request.headers.get("x-rsi-token"))) {
    return NextResponse.json({ error: "管理令牌无效。", code: "RSI_UNAUTHORIZED" }, { status: 401 });
  }

  const limited = await rateLimitRequest(clientKey(request, "rsi-version"), 60, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const url = new URL(request.url);
  const version = Number(url.searchParams.get("version"));
  if (!Number.isInteger(version) || version < 1) {
    return NextResponse.json({ error: "需要提供有效版本号。", code: "RSI_BAD_VERSION" }, { status: 400 });
  }

  const record = await fetchVersion(version).catch(() => null);
  if (!record) {
    return NextResponse.json({ error: "版本不存在。", code: "RSI_UNKNOWN_VERSION" }, { status: 404 });
  }

  return NextResponse.json(
    {
      version: record.version,
      parentVersion: record.parent_version,
      status: record.status,
      origin: record.origin,
      note: record.note,
      policy: record.policy,
      safetyIntact: safetyHash(record.safety_core) === CANONICAL_SAFETY_HASH,
      safetyHash: record.safety_hash,
      trainScore: record.train_score,
      heldoutScore: record.heldout_score,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
