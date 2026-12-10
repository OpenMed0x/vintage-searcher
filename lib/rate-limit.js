/**
 * Tiny in-memory rate limiter (fixed window), plus an optional shared backend.
 *
 * The in-memory map is per process: it is correct for a single node and good
 * enough to stop accidental hammering. Once the app runs on more than one
 * instance the counters stop being shared, so set UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN and every route call goes through Redis instead.
 * If the shared store is unreachable we fall back to the local map rather than
 * failing requests — availability wins over perfect accounting.
 */

const buckets = new Map();

const MAX_KEYS = 5000;

const REDIS_TIMEOUT_MS = 1500;

function redisConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  return url && token ? { url, token } : null;
}

export function sharedLimiterEnabled() {
  return redisConfig() !== null;
}

function prune(now) {
  if (buckets.size < MAX_KEYS) return;

  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

/**
 * @param {string} key        unique caller key (usually `${route}:${ip}`)
 * @param {number} limit      allowed requests per window
 * @param {number} windowMs   window length in milliseconds
 * @returns {{ok: boolean, remaining: number, retryAfter: number}}
 */
export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  prune(now);

  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }

  entry.count += 1;

  if (entry.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return { ok: true, remaining: limit - entry.count, retryAfter: 0 };
}

/**
 * Shared-store increment. `INCR` gives the current count, `PEXPIRE … NX` sets
 * the window only on the first hit so the window never slides, and `PTTL`
 * reports how long the caller has to wait.
 */
async function redisRateLimit(config, key, limit, windowMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REDIS_TIMEOUT_MS);

  try {
    const response = await fetch(`${config.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["PEXPIRE", key, windowMs, "NX"],
        ["PTTL", key],
      ]),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`redis ${response.status}`);

    const payload = await response.json();
    const count = Number(payload?.[0]?.result ?? 0);
    const ttl = Number(payload?.[2]?.result ?? windowMs);

    if (!Number.isFinite(count) || count <= 0) throw new Error("redis bad reply");

    if (count > limit) {
      return {
        ok: false,
        remaining: 0,
        retryAfter: Math.max(1, Math.ceil(Math.max(ttl, 0) / 1000)),
      };
    }

    return { ok: true, remaining: Math.max(0, limit - count), retryAfter: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Route-friendly entry point: uses the shared store when configured, otherwise
 * the in-process map. Always returns the same shape as `rateLimit`.
 */
export async function rateLimitRequest(key, limit, windowMs) {
  const config = redisConfig();
  if (!config) return rateLimit(key, limit, windowMs);

  try {
    return await redisRateLimit(config, key, limit, windowMs);
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        event: "rate_limit_fallback",
        reason: error?.message || String(error),
      }),
    );
    return rateLimit(key, limit, windowMs);
  }
}

export function clientKey(request, scope) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}

export function tooManyRequests(retryAfter) {
  return Response.json(
    { error: "请求过于频繁，请稍后再试。", retryAfter },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    },
  );
}

/** Test helper — clears all counters. */
export function resetRateLimits() {
  buckets.clear();
}
