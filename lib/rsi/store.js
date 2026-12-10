import { cloud } from "../cloud.js";

// Server-side data access for the self-improvement loop.
//
// Every table involved has RLS enabled and no grants for anon/authenticated, so
// these RPCs are the only path in. Reads are open (prompts and scores are not
// secrets); every write is gated by the admin secret, which exists so that a
// compromised browser session — or a bug in this very module — cannot promote a
// genome by writing a number into a table.

export class RsiNotConfigured extends Error {
  constructor() {
    super("RSI_ADMIN_SECRET is not configured");
    this.name = "RsiNotConfigured";
    this.code = "RSI_NOT_CONFIGURED";
  }
}

export class RsiError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "RsiError";
    this.code = code ?? "RSI_DB_ERROR";
  }
}

export function rsiConfigured() {
  return Boolean((process.env.RSI_ADMIN_SECRET || "").trim());
}

export function adminSecret() {
  const secret = (process.env.RSI_ADMIN_SECRET || "").trim();
  // The seed value lives in the database; the environment only holds a copy so
  // the app can authenticate. Equal to the value seeded in app_secrets.
  if (!secret) throw new RsiNotConfigured();
  return secret;
}

function fail(error) {
  const code = error?.code || "RSI_DB_ERROR";
  const message = error?.message || String(error);
  if (code === "42501") return new RsiError("管理密钥无效或越权访问", code);
  throw new RsiError(message, code);
}

async function rpc(fn, args) {
  const { data, error } = await cloud.database.rpc(fn, args);
  if (error) throw fail(error);
  return data;
}

/* --------------------------------- reads ---------------------------------- */

export async function fetchActiveGenome() {
  const data = await rpc("rsi_active_genome");
  return data ?? null;
}

export async function fetchCases(split) {
  const data = await rpc("rsi_cases", { p_split: split ?? null });
  return Array.isArray(data) ? data : [];
}

export async function fetchState() {
  const data = await rpc("rsi_state");
  return data ?? null;
}

export async function recallLessons({ tags = [], limit = 6 } = {}) {
  const data = await rpc("rsi_recall", { p_tags: tags, p_limit: limit });
  return Array.isArray(data) ? data : [];
}

export async function fetchVersion(version) {
  const data = await rpc("rsi_version", { p_version: version });
  return data ?? null;
}

/* --------------------------------- writes --------------------------------- */

export async function rememberLesson({ kind, body, tags = [], scoreDelta = null, version = null, runId = null }) {
  return rpc("rsi_remember", {
    p_secret: adminSecret(),
    p_kind: kind,
    p_body: body,
    p_tags: tags,
    p_score_delta: scoreDelta,
    p_version: version,
    p_run_id: runId,
  });
}

export async function setBaseline({ version, trainScore, heldoutScore }) {
  return rpc("rsi_set_baseline", {
    p_secret: adminSecret(),
    p_version: version,
    p_train: trainScore,
    p_heldout: heldoutScore,
  });
}

export async function saveGeneration(payload) {
  return rpc("rsi_save_generation", {
    p_secret: adminSecret(),
    p_payload: payload,
  });
}

export async function activateVersion({ version, reason }) {
  return rpc("rsi_activate_version", {
    p_secret: adminSecret(),
    p_version: version,
    p_reason: reason ?? "manual rollback",
  });
}

export async function addFeedback({ question, answer, rating, locale, note }) {
  return rpc("rsi_add_feedback", {
    p_question: question,
    p_answer: answer ?? null,
    p_rating: rating,
    p_locale: locale ?? null,
    p_note: note ?? null,
  });
}
