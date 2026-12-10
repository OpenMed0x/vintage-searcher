import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The contract of a backup file, and the checks a dump has to pass before any
// restore is allowed to touch the database. The database-side half of the same
// contract lives in db/migrations; this suite is the half that runs offline.

const {
  BACKUP_KIND,
  BACKUP_SCHEMA_VERSION,
  backupFileName,
  checksumLine,
  diffCounts,
  formatBytes,
  parseChecksumLine,
  summarisePayload,
  validatePayload,
} = await import("../../lib/backup-format.js");

const good = {
  kind: BACKUP_KIND,
  schema_version: BACKUP_SCHEMA_VERSION,
  created_at: "2026-12-10T17:46:30Z",
  release: "1.0.0-rc.2",
  tables: { profiles: [{ id: 1 }], saved_wines: [], rsi_cases: [{ id: 4 }, { id: 5 }] },
  counts: { profiles: 1, saved_wines: 0, rsi_cases: 2 },
  checksums: { profiles: "a".repeat(32), saved_wines: "empty", rsi_cases: "b".repeat(32) },
  row_total: 3,
};

test("a dump produced by the database passes validation", () => {
  const result = validatePayload(good);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.ok, true);
});

test("a payload from another product or version is refused", () => {
  assert.deepEqual(validatePayload({ ...good, kind: "something-else" }).errors, [
    `kind is "something-else", expected "${BACKUP_KIND}"`,
  ]);
  assert.equal(validatePayload({ ...good, schema_version: 2 }).ok, false);
  assert.equal(validatePayload(null).ok, false);
  assert.equal(validatePayload([]).ok, false);
});

test("a truncated table is caught before it can be restored", () => {
  const broken = { ...good, counts: { ...good.counts, rsi_cases: 41 } };
  const result = validatePayload(broken);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /rsi_cases declares 41 rows but carries 2/);
});

test("counts and checksums must describe tables the payload actually has", () => {
  assert.match(
    validatePayload({ ...good, counts: { ...good.counts, ghosts: 1 } }).errors.join("\n"),
    /counts mentions ghosts/,
  );
  assert.match(
    validatePayload({ ...good, checksums: { ghosts: "c".repeat(32) } }).errors.join("\n"),
    /checksums mentions ghosts/,
  );
  const notArray = validatePayload({ ...good, tables: { ...good.tables, profiles: {} } });
  assert.match(notArray.errors.join("\n"), /table profiles is not an array/);
});

test("a dump without checksums is a warning, not an error", () => {
  const { checksums, ...rest } = good;
  const result = validatePayload(rest);
  assert.equal(result.ok, true);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /cannot prove/);
});

test("an empty payload is refused, because restoring it would erase everything", () => {
  assert.match(validatePayload({ ...good, tables: {}, counts: {} }).errors.join("\n"), /tables is empty/);
});

test("summary counts rows, finds the biggest table and lists the empty ones", () => {
  const summary = summarisePayload(good);
  assert.equal(summary.tables, 3);
  assert.equal(summary.rows, 3);
  assert.deepEqual(summary.largest, { name: "rsi_cases", rows: 2 });
  assert.deepEqual(summary.empty, ["saved_wines"]);
  assert.equal(summary.release, "1.0.0-rc.2");
});

test("diffCounts reports what a restore would change, per table", () => {
  const rows = diffCounts(
    {},
    { profiles: 1, tasting_notes: 3 },
    {
      profiles: { rows_before: 2, rows_in_payload: 1 },
      tasting_notes: { rows_before: 3, rows_in_payload: 3 },
    },
  );
  assert.deepEqual(rows, [
    { table: "profiles", before: 2, after: 1, delta: -1 },
    { table: "tasting_notes", before: 3, after: 3, delta: 0 },
  ]);
});

test("file names sort chronologically and survive an odd release tag", () => {
  const name = backupFileName(new Date("2026-12-10T17:46:30.123Z"), "v1.0.0 rc/2");
  assert.equal(name, "vintage-searcher-20261210T174630Z-v1.0.0-rc-2.json.gz");
  const later = backupFileName(new Date("2026-12-11T00:00:00Z"), "1.0.0");
  assert.ok(later > name, "later dumps must sort after earlier ones");
  assert.equal(backupFileName(new Date("2026-01-01T00:00:00Z")), "vintage-searcher-20260101T000000Z-local.json.gz");
});

test("byte sizes stay readable", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(14209), "13.9 kB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5.00 MB");
  assert.equal(formatBytes(undefined), "0 B");
});

test("the sha256 sidecar is standard shasum format, and unreadable sidecars are rejected", () => {
  const hash = "3194f1d41fd3b109893359b5775e50b46896cce8c693a297825ef7ec8bb67d36";
  const line = checksumLine(hash, "dump.json.gz");
  assert.equal(line, `${hash}  dump.json.gz\n`);
  assert.deepEqual(parseChecksumLine(line), { hash, fileName: "dump.json.gz" });
  // Loose parsing would accept a sidecar whose hash belongs to another line;
  // strict is the point, so a prefixed line is rejected rather than guessed.
  assert.equal(parseChecksumLine(`x ${hash}  dump.json.gz`), null);
  assert.equal(parseChecksumLine("not a checksum"), null);
  assert.equal(parseChecksumLine(""), null);
});

test("the committed schema snapshot is complete and self-consistent", () => {
  const sql = readFileSync(new URL("../../db/schema.sql", import.meta.url), "utf8");
  const tables = [...sql.matchAll(/^create table public\.(\w+) \(/gm)].map((match) => match[1]);
  assert.equal(tables.length, 16, `expected 16 tables, found ${tables.length}`);
  for (const name of ["profiles", "articles", "rsi_cases", "error_groups", "backup_runs"]) {
    assert.ok(tables.includes(name), `schema.sql is missing table ${name}`);
  }
  // Every table has to come back with row level security on. A schema snapshot
  // that rebuilds tables without RLS would restore a database that is wide open.
  for (const name of tables) {
    assert.match(
      sql,
      new RegExp(`alter table public\\.${name} enable row level security;`),
      `schema.sql does not enable RLS on ${name}`,
    );
  }
  assert.match(sql, /create policy articles_insert_own/i, "the article policies are missing");
  assert.match(sql, /create or replace function public\.backup_restore/i, "the restore function is missing");
  // Internal helpers must be revoked; a granted helper is a database wipe
  // reachable with the publishable key.
  assert.ok(
    sql.includes("revoke all on function public._backup_restore(p_payload jsonb, p_dry_run boolean) from public"),
    "the internal restore helper is not revoked",
  );
  // service_role is the platform's own privileged role and is not reachable with
  // the publishable key; anon and authenticated are, so those two must never see
  // a helper that can delete every row without a secret.
  assert.doesNotMatch(
    sql,
    /grant execute on function public\._backup[^;]* to (anon|authenticated)/,
    "an internal helper was granted EXECUTE to a browser-reachable role",
  );
});

test("every operator script is wired to an npm command and stays out of git", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  for (const script of ["db:backup", "db:drill", "db:restore", "db:runs", "db:schema"]) {
    assert.ok(pkg.scripts[script], `package.json has no ${script} script`);
  }
  const gitignore = readFileSync(new URL("../../.gitignore", import.meta.url), "utf8");
  assert.match(gitignore, /^\/var\/$/m, "dumps live under var/ and must never be committed");
  assert.match(gitignore, /^\.env\*$/m, "env files must never be committed");
});
