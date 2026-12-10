/**
 * Shared plumbing for the operator scripts under `scripts/`.
 *
 * These scripts run on an operator's machine, not in the app: they read
 * `.env.local` for the RSI/backup secret and talk to the same PostgREST-style
 * RPC surface the app uses. Keeping the secret check inside the database (the
 * functions start with `rsi_assert_secret`) means a stolen script file is worth
 * nothing without the value.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

import { cloud } from "../../lib/cloud.js";

/** Minimal `.env` reader: KEY=VALUE, `#` comments, values may be quoted. */
export function parseEnv(text) {
  const out = {};
  for (const raw of String(text).split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** Load `.env.local` then `.env` without overriding the real environment. */
export function loadEnv(cwd = process.cwd()) {
  for (const file of [".env.local", ".env"]) {
    const path = resolve(cwd, file);
    if (!existsSync(path)) continue;
    const parsed = parseEnv(readFileSync(path, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

export function requireSecret() {
  const secret = (process.env.BACKUP_ADMIN_SECRET || process.env.RSI_ADMIN_SECRET || "").trim();
  if (!secret) {
    throw new Error(
      "No secret. Set RSI_ADMIN_SECRET (or BACKUP_ADMIN_SECRET) in the environment or .env.local; " +
        "it must match the rsi_admin_secret row in app_secrets.",
    );
  }
  return secret;
}

/** `--flag`, `--key=value`, and positional arguments. Unknown keys are rejected. */
export function parseArgs(argv, spec = {}) {
  const flags = new Set();
  const values = {};
  const positional = [];
  for (const arg of argv) {
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const body = arg.slice(2);
    const eq = body.indexOf("=");
    const key = eq === -1 ? body : body.slice(0, eq);
    if (!spec[key]) throw new Error(`unknown option --${key}`);
    if (spec[key] === "boolean") {
      flags.add(key);
    } else {
      if (eq === -1) throw new Error(`--${key} needs a value, e.g. --${key}=…`);
      values[key] = body.slice(eq + 1);
    }
  }
  return { flags, values, positional };
}

export async function rpc(name, args) {
  const { data, error } = await cloud.database.rpc(name, args);
  if (error) {
    const wrapped = new Error(error.message || "database call failed");
    wrapped.code = error.code;
    throw wrapped;
  }
  return data;
}

/** Column-aligned printer; keeps the CLI output readable without a dependency. */
export function printTable(headers, rows) {
  const widths = headers.map((header, index) =>
    Math.max(String(header).length, ...rows.map((row) => String(row[index] ?? "").length)),
  );
  const line = (cells, pad = " ") =>
    cells
      .map((cell, index) => String(cell ?? "").padEnd(widths[index], pad))
      .join("  ")
      .trimEnd();
  console.log(line(headers));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const row of rows) console.log(line(row));
}
