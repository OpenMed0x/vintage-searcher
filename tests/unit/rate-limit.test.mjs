import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import {
  rateLimit,
  rateLimitRequest,
  sharedLimiterEnabled,
  clientKey,
  tooManyRequests,
  resetRateLimits,
} from "../../lib/rate-limit.js";

beforeEach(() => resetRateLimits());

test("allows requests up to the limit", () => {
  for (let i = 0; i < 3; i += 1) {
    const result = rateLimit("t1", 3, 60_000);
    assert.equal(result.ok, true);
    assert.equal(result.remaining, 2 - i);
  }
});

test("blocks the request after the limit and reports retryAfter", () => {
  rateLimit("t2", 2, 60_000);
  rateLimit("t2", 2, 60_000);

  const blocked = rateLimit("t2", 2, 60_000);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfter >= 1 && blocked.retryAfter <= 60);
});

test("windows are per key", () => {
  rateLimit("a", 1, 60_000);
  assert.equal(rateLimit("a", 1, 60_000).ok, false);
  assert.equal(rateLimit("b", 1, 60_000).ok, true);
});

test("a new window resets the counter", async () => {
  rateLimit("t3", 1, 20);
  assert.equal(rateLimit("t3", 1, 20).ok, false);

  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(rateLimit("t3", 1, 20).ok, true);
});

test("clientKey prefers the first forwarded address", () => {
  const request = new Request("http://localhost/api/x", {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });

  assert.equal(clientKey(request, "search"), "search:203.0.113.7");
});

test("clientKey falls back to x-real-ip then to local", () => {
  const realIp = new Request("http://localhost/api/x", {
    headers: { "x-real-ip": "198.51.100.2" },
  });
  assert.equal(clientKey(realIp, "suggest"), "suggest:198.51.100.2");

  const none = new Request("http://localhost/api/x");
  assert.equal(clientKey(none, "suggest"), "suggest:local");
});

test("tooManyRequests emits 429 with Retry-After", async () => {
  const response = tooManyRequests(42);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "42");
  const body = await response.json();
  assert.equal(body.retryAfter, 42);
});

/* ------------------------- shared (Redis) backend ------------------------- */

function withRedis(config, run) {
  const before = {
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  };

  if (config) {
    process.env.UPSTASH_REDIS_REST_URL = config.url;
    process.env.UPSTASH_REDIS_REST_TOKEN = config.token;
  } else {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }

  return Promise.resolve(run()).finally(() => {
    for (const [key, value] of Object.entries({
      UPSTASH_REDIS_REST_URL: before.url,
      UPSTASH_REDIS_REST_TOKEN: before.token,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

function stubFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init?.body });
    return handler(url, init);
  };
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const redisReply = (count, ttl) => ({
  ok: true,
  json: async () => [
    { result: count },
    { result: 1 },
    { result: ttl },
  ],
});

test("falls back to the in-process map when no shared store is configured", async () => {
  await withRedis(null, async () => {
    assert.equal(sharedLimiterEnabled(), false);
    resetRateLimits();
    const first = await rateLimitRequest("fallback", 1, 60_000);
    const second = await rateLimitRequest("fallback", 1, 60_000);
    assert.equal(first.ok, true);
    assert.equal(second.ok, false);
  });
});

test("uses the shared store when configured", async () => {
  await withRedis({ url: "https://redis.test", token: "t" }, async () => {
    assert.equal(sharedLimiterEnabled(), true);
    const fetch = stubFetch(() => redisReply(2, 30_000));
    try {
      const result = await rateLimitRequest("shared", 5, 60_000);
      assert.equal(result.ok, true);
      assert.equal(result.remaining, 3);
      assert.match(fetch.calls[0].url, /^https:\/\/redis\.test\/pipeline$/);
      const sent = JSON.parse(fetch.calls[0].body);
      assert.deepEqual(sent[0], ["INCR", "shared"]);
      assert.deepEqual(sent[1], ["PEXPIRE", "shared", 60_000, "NX"]);
    } finally {
      fetch.restore();
    }
  });
});

test("shared store blocks past the limit and reports the TTL", async () => {
  await withRedis({ url: "https://redis.test", token: "t" }, async () => {
    const fetch = stubFetch(() => redisReply(9, 12_500));
    try {
      const result = await rateLimitRequest("shared-block", 8, 60_000);
      assert.equal(result.ok, false);
      assert.equal(result.remaining, 0);
      assert.equal(result.retryAfter, 13);
    } finally {
      fetch.restore();
    }
  });
});

test("a broken shared store degrades to the local map instead of failing", async () => {
  await withRedis({ url: "https://redis.test", token: "t" }, async () => {
    resetRateLimits();
    const fetch = stubFetch(() => {
      throw new Error("network down");
    });
    const warn = console.warn;
    console.warn = () => {};
    try {
      const result = await rateLimitRequest("degraded", 2, 60_000);
      assert.equal(result.ok, true);
      assert.equal(result.remaining, 1);
    } finally {
      console.warn = warn;
      fetch.restore();
    }
  });
});
