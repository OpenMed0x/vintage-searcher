import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { errorStoreConfigured, listErrorGroups } from "@/lib/error-store";
import { releaseStamp } from "@/lib/version";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Staff-only read of the grouped error table. Same secret as the RSI panel:
// both are operator surfaces, and a second secret would only mean a second place
// to leak one.

function tokenMatches(provided) {
  const expected = (process.env.RSI_ADMIN_TOKEN || process.env.RSI_ADMIN_SECRET || "").trim();
  if (!expected) return false;
  const a = Buffer.from(String(provided || ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request) {
  if (!errorStoreConfigured()) {
    return NextResponse.json(
      {
        error: "错误聚合未启用：需要设置 RSI_ADMIN_SECRET，并在 app_secrets 中存在同名条目。",
        code: "ERRORS_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  const limit = await rateLimitRequest(clientKey(request, "errors"), 30, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  if (!tokenMatches(request.headers.get("x-studio-token"))) {
    return NextResponse.json({ error: "无效的访问令牌。", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const days = Math.min(90, Math.max(1, Number(params.get("days")) || 7));
  const size = Math.min(200, Math.max(1, Number(params.get("limit")) || 50));

  try {
    const groups = await listErrorGroups({ days, limit: size });
    return NextResponse.json({ release: releaseStamp(), days, groups });
  } catch (error) {
    const status = error?.code === "42501" ? 401 : 500;
    return NextResponse.json(
      { error: error?.message || "读取失败", code: error?.code || "ERRORS_DB_ERROR" },
      { status },
    );
  }
}
