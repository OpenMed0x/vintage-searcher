#!/usr/bin/env node
/**
 * The audit trail: every dump, restore and drill the database has performed,
 * straight out of `backup_runs`. A backup that is never checked is a hope, so
 * this is the one command worth putting in a calendar reminder.
 *
 *   npm run db:runs
 *   npm run db:runs -- --limit=50
 */

import { formatBytes } from "../lib/backup-format.js";
import { loadEnv, parseArgs, printTable, requireSecret, rpc } from "./lib/cli.mjs";

loadEnv();

const { values } = parseArgs(process.argv.slice(2), { limit: "string" });
const limit = Math.min(200, Math.max(1, Number(values.limit) || 20));

const runs = await rpc("backup_runs_recent", { p_secret: requireSecret(), p_limit: limit });

if (runs.length === 0) {
  console.log("No backup has ever run against this database.");
  process.exit(0);
}

printTable(
  ["when (UTC)", "kind", "ok", "rows", "size", "note"],
  runs.map((run) => [
    new Date(run.created_at).toISOString().replace("T", " ").slice(0, 19),
    run.kind,
    run.ok ? "yes" : "NO",
    run.total_rows,
    run.payload_bytes ? formatBytes(run.payload_bytes) : "—",
    run.kind === "dump" && run.detail?.include_secrets ? "included app_secrets" : run.detail?.error || "",
  ]),
);

const lastOk = runs.find((run) => run.kind === "dump" && run.ok);
if (lastOk) {
  const hours = (Date.now() - new Date(lastOk.created_at).getTime()) / 36e5;
  console.log(`\nLast successful dump: ${hours < 1 ? "under an hour" : `${Math.floor(hours)} hours`} ago.`);
}
const lastDrill = runs.find((run) => run.kind === "drill");
if (!lastDrill) {
  console.log("No restore drill has ever run. Run `npm run db:drill` — it rolls itself back.");
} else if (!lastDrill.ok) {
  console.log("The last restore drill FAILED. Treat the backup as unproven until it passes.");
}
