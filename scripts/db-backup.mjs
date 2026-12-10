#!/usr/bin/env node
/**
 * Dump every table the product owns into one gzipped JSON file, plus a sha256
 * sidecar that `shasum -c` can verify without this script.
 *
 *   npm run db:backup
 *   npm run db:backup -- --out=/Volumes/Backup/vintage --release=v1.0.0
 *   npm run db:backup -- --with-secrets
 *
 * `app_secrets` is excluded unless you ask for it: those values also live in the
 * deployment environment, so a dump that is pasted into a support thread does not
 * leak the Stripe webhook and RSI keys for free.
 */

import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { backupFileName, checksumLine, formatBytes, summarisePayload, validatePayload } from "../lib/backup-format.js";
import { APP_VERSION } from "../lib/version.js";
import { loadEnv, parseArgs, printTable, requireSecret, rpc } from "./lib/cli.mjs";

loadEnv();

const { flags, values } = parseArgs(process.argv.slice(2), {
  out: "string",
  release: "string",
  "with-secrets": "boolean",
  json: "boolean",
});

const outDir = resolve(process.cwd(), values.out || "var/backups");
const release = values.release || APP_VERSION;
const includeSecrets = flags.has("with-secrets");

const payload = await rpc("backup_dump", {
  p_secret: requireSecret(),
  p_release: release,
  p_include_secrets: includeSecrets,
});

const check = validatePayload(payload);
if (!check.ok) {
  for (const error of check.errors) console.error(`invalid payload: ${error}`);
  process.exit(1);
}
for (const warning of check.warnings) console.warn(`warning: ${warning}`);

const summary = summarisePayload(payload);
const at = payload.created_at ? new Date(payload.created_at) : new Date();
const fileName = backupFileName(at, release);
const body = gzipSync(Buffer.from(JSON.stringify(payload), "utf8"), { level: 9 });
const sha = createHash("sha256").update(body).digest("hex");

mkdirSync(outDir, { recursive: true });
const filePath = resolve(outDir, fileName);
writeFileSync(filePath, body, { mode: 0o600 });
writeFileSync(`${filePath}.sha256`, checksumLine(sha, fileName), { mode: 0o600 });

if (flags.has("json")) {
  console.log(
    JSON.stringify({
      file: filePath,
      bytes: body.length,
      sha256: sha,
      release,
      tables: summary.tables,
      rows: summary.rows,
      include_secrets: includeSecrets,
    }),
  );
} else {
  console.log(`dump  ${filePath}`);
  console.log(`      ${formatBytes(body.length)} gzipped, ${summary.rows} rows over ${summary.tables} tables`);
  console.log(`      sha256 ${sha}`);
  printTable(
    ["table", "rows"],
    Object.entries(payload.counts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, rows]) => [name, rows]),
  );
  if (!includeSecrets) console.log("\napp_secrets was not included; a rebuild re-seeds it from the environment.");
  console.log("Copy this file off this machine — a backup on the same disk is not a backup.");
}
