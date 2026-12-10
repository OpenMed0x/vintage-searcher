#!/usr/bin/env node
/**
 * Prove the restore path without risking the data.
 *
 * The database dumps itself, deletes every row, re-inserts the dump, compares
 * the md5 of every table, and then rolls the whole thing back by raising inside
 * a subtransaction. Nothing survives except an audit row in `backup_runs`, so
 * this is safe to run against production on a schedule — and if it ever fails,
 * the failure is real, because it exercises the same code a restore uses.
 *
 *   npm run db:drill
 *   npm run db:drill -- --json
 */

import { formatBytes } from "../lib/backup-format.js";
import { loadEnv, parseArgs, printTable, requireSecret, rpc } from "./lib/cli.mjs";

loadEnv();

const { flags } = parseArgs(process.argv.slice(2), { json: "boolean" });

const report = await rpc("backup_drill", { p_secret: requireSecret() });
const ok = report.ok === true;

if (flags.has("json")) {
  console.log(JSON.stringify({ ok, verified: report.verified ?? null, duration_ms: report.duration_ms }));
} else {
  console.log(
    `drill ${ok ? "passed" : "FAILED"} — ${report.duration_ms} ms, ` +
      `${report.row_total ?? "?"} rows, rolled back: ${report.rolled_back ? "yes" : "no"}`,
  );
  if (report.error) console.error(`error: ${report.error}`);
  printTable(
    ["table", "live", "replayed", "checksum"],
    Object.entries(report.tables ?? {}).map(([name, entry]) => [
      name,
      entry.rows_before,
      entry.rows_in_payload,
      entry.rows_before === entry.rows_in_payload ? "same" : "DIFFERS",
    ]),
  );
  if (report.verified !== undefined) {
    console.log(`\nverified against dump checksums: ${report.verified ? "yes" : "no"}`);
  }
}

process.exit(ok ? 0 : 1);
