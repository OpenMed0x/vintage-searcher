import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { SAMPLE_DEEP, SAMPLE_DEFAULT, SAMPLE_FULL, runGeneration } from "@/lib/rsi/loop";
import { RsiNotConfigured, rsiConfigured } from "@/lib/rsi/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// One generation costs a few dozen local model calls, so it runs behind a
// second lock: only one at a time, and at most one every two minutes per caller.
// Concurrent runs would race on the version number and, worse, let two
// candidates be judged against the same baseline and both "promoted".
let running = false;

function tokenMatches(provided) {
  const expected = (process.env.RSI_ADMIN_TOKEN || process.env.RSI_ADMIN_SECRET || "").trim();
  if (!expected) return false;
  const a = Buffer.from(String(provided || ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function readSample(value) {
  if (value === "deep") return SAMPLE_DEEP;
  if (value === "full") return SAMPLE_FULL;
  if (value === "default" || value === undefined || value === null) return SAMPLE_DEFAULT;
  if (typeof value === "object") {
    return {
      train: Math.max(1, Math.min(SAMPLE_DEEP.train, Number(value.train) || SAMPLE_DEFAULT.train)),
      heldout: Math.max(0, Math.min(SAMPLE_DEEP.heldout, Number(value.heldout) || SAMPLE_DEFAULT.heldout)),
    };
  }
  return SAMPLE_DEFAULT;
}

export async function POST(request) {
  if (!rsiConfigured()) {
    return NextResponse.json(
      {
        error: "自进化未启用：需要设置 RSI_ADMIN_SECRET 与 RSI_ADMIN_TOKEN。",
        code: "RSI_NOT_CONFIGURED",
        href: "/studio/rsi",
      },
      { status: 503 },
    );
  }

  if (!tokenMatches(request.headers.get("x-rsi-token"))) {
    return NextResponse.json({ error: "管理令牌无效。", code: "RSI_UNAUTHORIZED" }, { status: 401 });
  }

  const limited = await rateLimitRequest(clientKey(request, "rsi-run"), 1, 120_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  if (running) {
    return NextResponse.json({ error: "已经有一代在跑，请等它结束。", code: "RSI_BUSY" }, { status: 409 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  running = true;
  const startedAt = Date.now();

  try {
    const result = await runGeneration({ sample: readSample(body?.sample), origin: "manual" });

    return NextResponse.json(
      {
        ...result,
        // Baseline and candidate trial arrays are large; the panel reads the
        // ledger instead.
        baseline: result.baseline
          ? {
              trainScore: result.baseline.trainScore,
              heldoutScore: result.baseline.heldoutScore,
              hardFails: result.baseline.hardFails,
            }
          : null,
        candidate: result.candidate
          ? {
              trainScore: result.candidate.trainScore,
              heldoutScore: result.candidate.heldoutScore,
              hardFails: result.candidate.hardFails,
            }
          : null,
        elapsedMs: Date.now() - startedAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RsiNotConfigured) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
    }
    return NextResponse.json(
      { error: error?.message || "进化失败", code: error?.code ?? "RSI_RUN_FAILED" },
      { status: 500 },
    );
  } finally {
    running = false;
  }
}
