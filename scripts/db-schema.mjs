#!/usr/bin/env node
/**
 * Regenerate `db/schema.sql` from the live catalog, or check that the committed
 * copy still matches it.
 *
 *   npm run db:schema            # rewrite the file
 *   npm run db:schema -- --check # exit 1 if it drifted (used by CI)
 *
 * A data dump restores rows; it cannot rebuild a table, a policy or a function.
 * This is the other half of "we could rebuild this from scratch", and the check
 * mode is what stops it from quietly going stale.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { loadEnv, parseArgs, requireSecret, rpc } from "./lib/cli.mjs";

loadEnv();

const { flags, values } = parseArgs(process.argv.slice(2), { check: "boolean", verify: "boolean", out: "string" });
const outPath = resolve(process.cwd(), values.out || "db/schema.sql");

// The generation timestamp is the only line that cannot be stable, and it is
// redundant with the commit date, so the header is rewritten to a fixed block:
// that is what makes --check able to compare two files byte for byte.
const HEADER = [
  "-- Vintage Searcher database schema.",
  "-- Generated from the live catalog by `npm run db:schema`. Do not edit by hand.",
  "-- `npm run db:schema --check` compares this file with the database.",
  "-- `npm run db:schema --verify` replays it into a throwaway schema.",
  "",
  "",
].join("\n");

const normalise = (text) =>
  HEADER + text.replace(/^(?:--[^\n]*\n)+/, "").replace(/^\n+/, "");

const secret = requireSecret();

if (flags.has("verify")) {
  const result = await rpc("backup_schema_selftest", { p_secret: secret });
  if (!result.ok) {
    console.error(`schema replay FAILED: ${result.error}`);
    console.error(`  tables rebuilt: ${result.tables}, functions rebuilt: ${result.functions}`);
    process.exit(1);
  }
  console.log(
    `schema replay ok — ${result.tables} tables and ${result.functions} functions rebuilt in a throwaway schema, then dropped`,
  );
  process.exit(0);
}

const ddl = normalise(await rpc("backup_schema", { p_secret: secret }));

if (!ddl.includes("create table public.profiles")) {
  console.error("generated schema does not contain profiles — refusing to write it");
  process.exit(1);
}

if (flags.has("check")) {
  let current = "";
  try {
    current = readFileSync(outPath, "utf8");
  } catch {
    console.error(`${outPath} does not exist. Run \`npm run db:schema\`.`);
    process.exit(1);
  }
  if (current !== ddl) {
    const a = current.split("\n");
    const b = ddl.split("\n");
    const at = a.findIndex((line, index) => line !== b[index]);
    console.error(`db/schema.sql is stale — the database differs at line ${at + 1}:`);
    console.error(`  file: ${a[at] ?? "(end of file)"}`);
    console.error(`  live: ${b[at] ?? "(end of file)"}`);
    console.error("Run `npm run db:schema` and commit the result.");
    process.exit(1);
  }
  console.log("db/schema.sql matches the database");
  process.exit(0);
}

writeFileSync(outPath, ddl, "utf8");
const lines = ddl.split("\n").length;
console.log(`wrote ${outPath} (${lines} lines)`);
