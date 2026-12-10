import { createHash } from "node:crypto";

import { cloud } from "./cloud.js";
import { releaseStamp } from "./version.js";

// First-party error aggregation.
//
// The log lines in lib/monitor.js answer "did something fail just now"; this
// answers "which failure keeps happening, since when, and did it start with this
// release". Those are different questions, and the second one is the one that
// actually gets an incident closed.
//
// Nothing here is reachable from the browser: the table has RLS on with no
// grants, and both functions require the studio secret. The only writer is
// /api/monitor on the server.

const MAX_MESSAGE = 400;
const MAX_STACK = 1200;

export function errorStoreConfigured() {
  return Boolean((process.env.RSI_ADMIN_SECRET || "").trim());
}

/**
 * Groups failures that are the same bug reported by different users.
 *
 * Message text is normalised before hashing: ids, ports, quoted values and
 * stack-specific numbers turn one bug into fifty rows otherwise, and a list of
 * fifty near-identical rows is the same as no list at all.
 */
export function fingerprintError({ name, message }) {
  const normalised = `${String(name || "Error")}: ${String(message || "")}`
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<uuid>")
    .replace(/\b0x[0-9a-f]+\b/g, "<hex>")
    // Query strings carry cache-busters and referrers, not identity: two readers
    // hitting the same broken page with different tracking params are one bug.
    // They are removed rather than replaced so the marker itself cannot split a
    // group that reported a query string from one that did not.
    .replace(/\?[^\s'"<]*/g, "")
    .replace(/'(?:[^']{0,80})'/g, "<value>")
    .replace(/"(?:[^"]{0,80})"/g, "<value>")
    .replace(/\/[a-z0-9][a-z0-9\-/[\]]{2,120}/gi, "<path>")
    .replace(/\b\d{2,}\b/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);

  return createHash("sha256").update(normalised).digest("hex").slice(0, 32);
}

/**
 * Records one failure. Never throws: monitoring that can take the page down is
 * worse than monitoring that loses a sample.
 */
export async function recordError({ name, message, path, scope, stack } = {}) {
  if (!errorStoreConfigured()) return { stored: false, reason: "not-configured" };

  const text = String(message || "").trim().slice(0, MAX_MESSAGE);
  if (!text) return { stored: false, reason: "empty" };

  try {
    const { error } = await cloud.database.rpc("error_record", {
      p_secret: process.env.RSI_ADMIN_SECRET,
      p_fingerprint: fingerprintError({ name, message: text }),
      p_name: String(name || "Error"),
      p_message: text,
      p_path: path ? String(path).slice(0, 160) : null,
      p_release: releaseStamp(),
      p_scope: scope ? String(scope).slice(0, 24) : null,
      p_stack_head: stack ? String(stack).slice(0, MAX_STACK) : null,
    });
    if (error) return { stored: false, reason: error.code || "db-error" };
    return { stored: true };
  } catch (error) {
    return { stored: false, reason: error?.code || "exception" };
  }
}

/** Grouped failures for the staff panel. Throws on a bad secret, by design. */
export async function listErrorGroups({ days = 7, limit = 50 } = {}) {
  const secret = (process.env.RSI_ADMIN_SECRET || "").trim();
  if (!secret) {
    const error = new Error("error store is not configured");
    error.code = "ERRORS_NOT_CONFIGURED";
    throw error;
  }

  const { data, error } = await cloud.database.rpc("errors_recent", {
    p_secret: secret,
    p_days: days,
    p_limit: limit,
  });
  if (error) {
    const wrapped = new Error(error.message || "error store query failed");
    wrapped.code = error.code;
    throw wrapped;
  }
  return Array.isArray(data) ? data : [];
}
