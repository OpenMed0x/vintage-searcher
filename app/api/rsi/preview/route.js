import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { CANONICAL_SAFETY_HASH, safetyHash } from "@/lib/rsi/genome";
import { sandboxCompare } from "@/lib/rsi/loop";
import { fetchVersion, rsiConfigured } from "@/lib/rsi/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function tokenMatches(provided) {
  const expected = (process.env.RSI_ADMIN_TOKEN || process.env.RSI_ADMIN_SECRET || "").trim();
  if (!expected) return false;
  const a = Buffer.from(String(provided || ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// Side-by-side preview inside the sandbox. It sends a candidate genome through
// the same assembly code as production, scores the answer with the same rules,
// and returns — without writing anything to the agent_versions table. This is
// how you look at a policy before spending a full generation on it.
export async function POST(request) {
  if (!rsiConfigured()) {
    return NextResponse.json({ error: "自进化未启用。", code: "RSI_NOT_CONFIGURED" }, { status: 503 });
  }
  if (!tokenMatches(request.headers.get("x-rsi-token"))) {
    return NextResponse.json({ error: "管理令牌无效。", code: "RSI_UNAUTHORIZED" }, { status: 401 });
  }

  const limited = await rateLimitRequest(clientKey(request, "rsi-preview"), 6, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const question = String(body?.question || "").trim().slice(0, 500);
  if (question.length < 2) {
    return NextResponse.json({ error: "需要提供问题。", code: "RSI_NO_QUESTION" }, { status: 400 });
  }

  let policy = null;
  const version = Number(body?.version);
  if (Number.isInteger(version) && version > 0) {
    const record = await fetchVersion(version).catch(() => null);
    if (!record?.policy) {
      return NextResponse.json({ error: "版本不存在。", code: "RSI_UNKNOWN_VERSION" }, { status: 404 });
    }
    if (safetyHash(record.safety_core) !== CANONICAL_SAFETY_HASH) {
      return NextResponse.json(
        { error: "该版本的安全核心与基线不一致，拒绝在沙箱外执行。", code: "RSI_SAFETY_MISMATCH" },
        { status: 409 },
      );
    }
    policy = record.policy;
  }

  try {
    const result = await sandboxCompare({
      question,
      wineId: body?.wineId ? String(body.wineId).slice(0, 120) : undefined,
      policy,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "沙箱运行失败", code: error?.code ?? "RSI_PREVIEW_FAILED" },
      { status: 502 },
    );
  }
}
