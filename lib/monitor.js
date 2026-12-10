/**
 * Minimal observability without a vendor SDK.
 *
 * Everything goes out as one structured JSON line so the platform log viewer
 * can filter on it, and — when MONITOR_WEBHOOK_URL is set — the same payload is
 * posted to whatever sink is in use (Sentry tunnel, Slack, a log drain).
 *
 * Rules: never log raw emails, tokens or note bodies. Context is scrubbed
 * narrowly on purpose; a monitoring tool that leaks user data is worse than no
 * monitoring.
 */

const MAX_FIELD_LENGTH = 400;

function scrub(value) {
  if (value == null) return undefined;
  if (typeof value === "string") {
    return value.length > MAX_FIELD_LENGTH
      ? `${value.slice(0, MAX_FIELD_LENGTH)}…`
      : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 20).map(scrub);
  if (typeof value === "object") {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (/email|token|password|secret|authorization|cookie/i.test(key)) continue;
      out[key] = scrub(entry);
    }
    return out;
  }
  return undefined;
}

function emit(level, event, context) {
  const line = {
    ts: new Date().toISOString(),
    level,
    event,
    ...scrub(context),
  };
  const serialised = JSON.stringify(line);
  if (level === "error") console.error(serialised);
  else console.warn(serialised);
  return line;
}

export function logEvent(level, event, context = {}) {
  return emit(level, event, context);
}

async function forward(payload) {
  const url = (process.env.MONITOR_WEBHOOK_URL || "").trim();
  if (!url) return { forwarded: false, reason: "not-configured" };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { forwarded: response.ok, status: response.status };
  } catch (error) {
    return { forwarded: false, reason: "network", detail: String(error) };
  }
}

export async function reportError(error, context = {}) {
  const line = emit("error", "client_error", {
    name: error?.name ?? "Error",
    message: error?.message ?? String(error),
    stack: error?.stack?.split("\n").slice(0, 6).join("\n"),
    ...context,
  });
  await forward(line);
  return line;
}

export async function reportVital(metric) {
  // One line per metric keeps the log cheap; web vitals arrive on every page.
  return emit("info", "web_vital", {
    name: metric?.name,
    value: Math.round(Number(metric?.value) || 0),
    rating: metric?.rating,
    path: metric?.path,
  });
}
