/**
 * Pure helpers for the backup CLI.
 *
 * Nothing here touches the network, the filesystem or a framework, so the unit
 * tests can run it straight from `node --test` and a reviewer can read the whole
 * contract of a backup file in one screen. The database side lives in
 * `db/migrations/2026-12-11-backup-and-drill.sql`.
 */

export const BACKUP_KIND = "vintage-searcher.backup";
export const BACKUP_SCHEMA_VERSION = 1;

/** e.g. `vintage-searcher-20261211T013600Z-1.0.0-rc.2.json.gz` */
export function backupFileName(at = new Date(), release = "") {
  const stamp = at
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  const tag = String(release || "local").replace(/[^0-9A-Za-z.+-]/g, "-");
  return `vintage-searcher-${stamp}-${tag}.json.gz`;
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Structural check of a dump before anyone restores it. Returns errors (must
 * stop) separately from warnings (worth printing, not fatal), because the two
 * have very different consequences: a broken payload must never reach the
 * database, a dump without checksums is merely unverifiable.
 */
export function validatePayload(payload) {
  const errors = [];
  const warnings = [];

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, errors: ["payload is not an object"], warnings };
  }
  if (payload.kind !== BACKUP_KIND) {
    errors.push(`kind is "${payload.kind ?? "(missing)"}", expected "${BACKUP_KIND}"`);
  }
  if (payload.schema_version !== BACKUP_SCHEMA_VERSION) {
    errors.push(
      `schema_version is ${JSON.stringify(payload.schema_version)}, this build only reads ${BACKUP_SCHEMA_VERSION}`,
    );
  }

  const tables = payload.tables;
  if (!tables || typeof tables !== "object" || Array.isArray(tables)) {
    errors.push("tables is not an object");
    return { ok: errors.length === 0, errors, warnings };
  }
  if (Object.keys(tables).length === 0) errors.push("tables is empty");

  const counts = payload.counts;
  if (counts && typeof counts === "object") {
    for (const [name, rows] of Object.entries(tables)) {
      if (!Array.isArray(rows)) {
        errors.push(`table ${name} is not an array`);
        continue;
      }
      const declared = counts[name];
      if (declared !== undefined && declared !== rows.length) {
        errors.push(`table ${name} declares ${declared} rows but carries ${rows.length}`);
      }
    }
    for (const name of Object.keys(counts)) {
      if (!(name in tables)) errors.push(`counts mentions ${name}, which is not in tables`);
    }
  } else {
    warnings.push("payload has no counts block");
  }

  const checksums = payload.checksums;
  if (!checksums || typeof checksums !== "object") {
    warnings.push("payload has no checksums block, so a restore cannot prove it wrote what it read");
  } else {
    for (const name of Object.keys(checksums)) {
      if (!(name in tables)) errors.push(`checksums mentions ${name}, which is not in tables`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

/** Totals and shape, for logs and for the shell to print before it writes. */
export function summarisePayload(payload) {
  const tables = payload?.tables ?? {};
  const names = Object.keys(tables);
  let rows = 0;
  let largest = { name: null, rows: 0 };
  for (const name of names) {
    const n = Array.isArray(tables[name]) ? tables[name].length : 0;
    rows += n;
    if (n > largest.rows) largest = { name, rows: n };
  }
  return {
    tables: names.length,
    rows,
    largest,
    empty: names.filter((name) => (tables[name] ?? []).length === 0),
    release: payload?.release ?? null,
    createdAt: payload?.created_at ?? null,
  };
}

/** Rows that a restore would delete and re-insert, keyed by table. */
export function diffCounts(before = {}, payload = {}, report = null) {
  const names = new Set([...Object.keys(before), ...Object.keys(payload)]);
  const out = [];
  for (const name of [...names].sort()) {
    const rowsBefore = report?.[name]?.rows_before ?? before[name] ?? 0;
    const rowsAfter = report?.[name]?.rows_in_payload ?? (payload[name] ?? []).length;
    out.push({ table: name, before: rowsBefore, after: rowsAfter, delta: rowsAfter - rowsBefore });
  }
  return out;
}

/** Standard `<hash>  <file>` line, so `shasum -c` verifies it without our code. */
export function checksumLine(hash, fileName) {
  return `${hash}  ${fileName}\n`;
}

/** Parse a sidecar produced by checksumLine. Returns `{ hash, fileName }` or null. */
export function parseChecksumLine(text) {
  const line = String(text || "").split("\n").find((entry) => entry.trim() !== "");
  if (!line) return null;
  const match = line.trim().match(/^([0-9a-f]{64})\s+\*?(.+)$/i);
  return match ? { hash: match[1].toLowerCase(), fileName: match[2] } : null;
}
