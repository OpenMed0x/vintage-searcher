/**
 * Wine import pipeline.
 *
 * Turns a CSV or JSON file you have the right to use into records this site can
 * serve. Nothing here fetches anything: the point is that the catalogue grows
 * only from data whose licence you can point at.
 *
 * Usage:
 *   node scripts/import-wines.mjs --in ./my-wines.csv --source "Acme Wine Data" \
 *     --licence "Commercial licence, 2026" --dry-run
 *   node scripts/import-wines.mjs --in ./my-wines.json --source "Acme Wine Data" \
 *     --licence "Commercial licence, 2026"
 *
 * Output: data/imported-wines.mjs (merged into lib/local-data.js at build time).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { localWines } from "../lib/local-data.js";

const REQUIRED = ["name", "winery", "country", "region", "type"];
const VALID_TYPES = new Set([
  "red",
  "white",
  "rosé",
  "rose",
  "sparkling",
  "fortified",
  "dessert",
  "orange",
]);

/* --------------------------------- parsing -------------------------------- */

/** RFC4180-ish CSV reader: handles quoted fields, escaped quotes, CRLF. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    if (row.length > 1 || (row.length === 1 && row[0].trim() !== "")) {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      pushField();
    } else if (char === "\n") {
      pushField();
      pushRow();
    } else if (char === "\r") {
      // swallow: handled by the \n branch
    } else {
      field += char;
    }
  }

  pushField();
  pushRow();

  if (rows.length === 0) return [];
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  return rows.slice(1).map((cells) => {
    const record = {};
    header.forEach((key, index) => {
      record[key] = (cells[index] ?? "").trim();
    });
    return record;
  });
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function toNumber(value) {
  if (value === "" || value == null) return null;
  const parsed = Number(String(value).replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function toList(value) {
  if (!value) return [];
  return String(value)
    .split(/[;|]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * Validates and normalises one source record.
 * @returns {{ok: true, wine: object} | {ok: false, reason: string}}
 */
export function normaliseRecord(record, meta) {
  for (const field of REQUIRED) {
    if (!record[field]) return { ok: false, reason: `missing ${field}` };
  }

  const type = String(record.type).toLowerCase().trim();
  if (!VALID_TYPES.has(type)) return { ok: false, reason: `unknown type "${type}"` };

  const vintage = record.vintage ? String(record.vintage).trim() : null;
  if (vintage && !/^(19|20)\d{2}$|^NV$/i.test(vintage)) {
    return { ok: false, reason: `bad vintage "${vintage}"` };
  }

  const score100 = toNumber(record.score100 ?? record.score_100);
  if (score100 !== null && (score100 < 50 || score100 > 100)) {
    return { ok: false, reason: `score100 out of range (${score100})` };
  }

  const image = record.image || null;
  if (image && !/^https:\/\//i.test(image)) {
    return { ok: false, reason: "image must be an https URL" };
  }

  const name = String(record.name).trim();
  const winery = String(record.winery).trim();
  const id =
    record.id?.trim() ||
    slugify(`${winery}-${name}-${vintage || "nv"}`) ||
    slugify(`${winery}-${name}`);

  return {
    ok: true,
    wine: {
      id,
      name,
      designation: name,
      winery,
      vintage,
      country: String(record.country).trim(),
      region: String(record.region).trim(),
      subregion: record.subregion || null,
      type,
      grapes: toList(record.grapes),
      score100,
      score: score100 === null ? null : Math.round((score100 / 5) * 10) / 10,
      tastingNote: record.tastingnote || record.tasting_note || null,
      reviewer: record.reviewer || meta.source,
      reviewDate: record.reviewdate || record.review_date || null,
      image,
      price: record.price ? { min: toNumber(record.price), currency: record.currency || "GBP" } : null,
      source: "imported",
      sourceLicence: meta.licence,
    },
  };
}

/* ---------------------------------- main ---------------------------------- */

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function readRecords(file) {
  const text = fs.readFileSync(file, "utf8");
  if (path.extname(file).toLowerCase() === ".json") {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("JSON input must be an array of records");
    return parsed;
  }
  return parseCsv(text);
}

function renderModule(wines, meta) {
  const header = [
    "// Generated by scripts/import-wines.mjs — do not edit by hand.",
    `// Source: ${meta.source}`,
    `// Licence: ${meta.licence}`,
    `// Imported: ${new Date().toISOString()}`,
    `// Records: ${wines.length}`,
    "",
  ].join("\n");

  return `${header}export const importedWines = ${JSON.stringify(wines, null, 2)};\n`;
}

function main() {
  const args = parseArgs(process.argv);

  if (!args.in || !args.source || !args.licence) {
    console.error(
      "Usage: node scripts/import-wines.mjs --in <file.csv|json> --source <name> --licence <text> [--dry-run]",
    );
    process.exit(1);
  }

  const inputPath = path.resolve(args.in);
  if (!fs.existsSync(inputPath)) {
    console.error(`Input not found: ${inputPath}`);
    process.exit(1);
  }

  const meta = { source: String(args.source), licence: String(args.licence) };
  const records = readRecords(inputPath);
  const known = new Set(localWines.map((wine) => wine.id));

  const accepted = [];
  const rejected = [];
  const duplicates = [];

  for (const record of records) {
    const result = normaliseRecord(record, meta);
    if (!result.ok) {
      rejected.push({ record, reason: result.reason });
      continue;
    }
    if (known.has(result.wine.id)) {
      duplicates.push(result.wine.id);
      continue;
    }
    known.add(result.wine.id);
    accepted.push(result.wine);
  }

  console.log(`read ${records.length} records from ${path.basename(inputPath)}`);
  console.log(`  accepted : ${accepted.length}`);
  console.log(`  duplicates: ${duplicates.length}`);
  console.log(`  rejected : ${rejected.length}`);

  if (rejected.length) {
    const reasons = new Map();
    for (const entry of rejected) {
      reasons.set(entry.reason, (reasons.get(entry.reason) || 0) + 1);
    }
    for (const [reason, count] of [...reasons].sort((a, b) => b[1] - a[1])) {
      console.log(`  - ${reason} (${count})`);
    }
  }

  if (!accepted.length) {
    console.error("Nothing valid to import — data/imported-wines.mjs left untouched.");
    process.exit(2);
  }

  if (args["dry-run"]) {
    console.log("dry run: no file written");
    return;
  }

  const outPath = path.resolve(args.out || "data/imported-wines.mjs");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, renderModule(accepted, meta));
  console.log(`wrote ${accepted.length} wines to ${path.relative(process.cwd(), outPath)}`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main();
}
