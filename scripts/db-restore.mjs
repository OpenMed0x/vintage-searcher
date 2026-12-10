#!/usr/bin/env node
/**
 * Restore the database from a dump.
 *
 *   npm run db:restore -- var/backups/vintage-searcher-….json.gz
 *   npm run db:restore -- var/backups/….json.gz --apply --yes
 *
 * Dry run is the default, because the difference between the two modes is
 * "reads a file" and "deletes every row the site has". `--apply` additionally
 * demands `--yes` so a shell history replay cannot perform it by accident.
 *
 * The database does the actual work and verifies itself: rows are deleted
 * child-first, re-inserted with their original identity ids, and the md5 of
 * every table is compared against the dump. A mismatch raises, and the whole
 * restore rolls back.
 */

import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { diffCounts, parseChecksumLine, summarisePayload, validatePayload } from "../lib/backup-format.js";
import { loadEnv, parseArgs, printTable, requireSecret, rpc } from "./lib/cli.mjs";

loadEnv();

const { flags, positional } = parseArgs(process.argv.slice(2), {
  apply: "boolean",
  yes: "boolean",
  force: "boolean",
  json: "boolean",
});

const target = positional[0];
if (!target) {
  console.error("usage: npm run db:restore -- <dump.json.gz> [--apply --yes]");
  process.exit(2);
}

const apply = flags.has("apply");
if (apply && !flags.has("yes")) {
  console.error("--apply deletes and rewrites every table. Re-run with --apply --yes if that is what you mean.");
  process.exit(2);
}

const filePath = resolve(process.cwd(), target);
if (!existsSync(filePath)) {
  console.error(`no such file: ${filePath}`);
  process.exit(2);
}

const raw = readFileSync(filePath);
const isGzip = raw[0] === 0x1f && raw[1] === 0x8b;
const text = (isGzip ? gunzipSync(raw) : raw).toString("utf8");
const actualHash = createHash("sha256").update(raw).digest("hex");

// Verify against the sidecar first: a truncated download should be caught here,
// not half-way through a delete.
const sidecar = `${filePath}.sha256`;
if (existsSync(sidecar)) {
  const expected = parseChecksumLine(readFileSync(sidecar, "utf8"));
  if (!expected) {
    console.error(`unreadable checksum file: ${sidecar}`);
    process.exit(2);
  }
  if (expected.hash !== actualHash) {
    console.error(`sha256 mismatch: sidecar says ${expected.hash}, file is ${actualHash}`);
    process.exit(1);
  }
  console.log(`sha256 ok (${actualHash.slice(0, 12)}…)`);
} else if (!flags.has("force")) {
  console.error(`no ${sidecar.split("/").pop()} next to the dump; pass --force to restore an unverified file`);
  process.exit(2);
} else {
  console.warn("warning: no checksum sidecar, restoring an unverified file");
}

let payload;
try {
  payload = JSON.parse(text);
} catch (error) {
  console.error(`not valid JSON: ${error.message}`);
  process.exit(2);
}

const check = validatePayload(payload);
if (!check.ok) {
  for (const error of check.errors) console.error(`invalid payload: ${error}`);
  process.exit(1);
}
for (const warning of check.warnings) console.warn(`warning: ${warning}`);

const summary = summarisePayload(payload);
if (summary.createdAt) console.log(`dump taken ${summary.createdAt}${summary.release ? ` (release ${summary.release})` : ""}`);
console.log(`${summary.rows} rows over ${summary.tables} tables`);

const report = await rpc("backup_restore", {
  p_secret: requireSecret(),
  p_payload: payload,
  p_dry_run: !apply,
});

const rows = diffCounts({}, payload.counts, report.tables);

if (flags.has("json")) {
  console.log(JSON.stringify({ mode: report.mode, verified: report.verified ?? null, rows }));
} else {
  printTable(
    ["table", "live", "dump", "delta"],
    rows.map((row) => [row.table, row.before, row.after, row.delta > 0 ? `+${row.delta}` : row.delta]),
  );
  if (report.tables_untouched?.length) {
    console.log(`\nleft untouched (not in this dump): ${report.tables_untouched.join(", ")}`);
  }
  if (apply) {
    console.log(`\nrestored ${report.row_total} rows, checksums ${report.verified ? "match" : "not verified"}`);
    console.log("Run `npm run db:drill` and reload the site to confirm it reads the restored data.");
  } else {
    console.log("\nDry run: nothing was written. Re-run with --apply --yes to perform it.");
  }
}
