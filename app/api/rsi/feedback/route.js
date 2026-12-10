import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { addFeedback, rememberLesson, rsiConfigured } from "@/lib/rsi/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Real visitor feedback is the only signal in this system that was not invented
// by the evaluation set. A thumbs-down is written to memory immediately so the
// next reflection sees it, even before it becomes a formal evaluation case.
export async function POST(request) {
  const limited = await rateLimitRequest(clientKey(request, "rsi-feedback"), 10, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON。", code: "RSI_BAD_BODY" }, { status: 400 });
  }

  const question = String(body?.question || "").trim().slice(0, 500);
  const answer = String(body?.answer || "").trim().slice(0, 4000);
  const rating = Number(body?.rating);
  const locale = String(body?.locale || "").slice(0, 8);

  if (question.length < 2) {
    return NextResponse.json({ error: "缺少问题内容。", code: "RSI_NO_QUESTION" }, { status: 400 });
  }
  if (rating !== 1 && rating !== -1) {
    return NextResponse.json({ error: "rating 只能是 1 或 -1。", code: "RSI_BAD_RATING" }, { status: 400 });
  }

  try {
    const id = await addFeedback({ question, answer, rating, locale });
    let remembered = false;

    if (rating === -1 && rsiConfigured()) {
      remembered = Boolean(
        await rememberLesson({
          kind: "failure",
          body: `用户反馈差评：${question.slice(0, 200)}`,
          tags: ["feedback", locale === "zh" ? "zh" : "en"].filter(Boolean),
        }).catch(() => null),
      );
    }

    return NextResponse.json({ ok: true, id, remembered }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "反馈写入失败", code: error?.code ?? "RSI_FEEDBACK_FAILED" },
      { status: 502 },
    );
  }
}
