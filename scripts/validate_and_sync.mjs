#!/usr/bin/env node
/**
 * Validates doomsday_prophecies_timeline.csv integrity and keeps
 * INITIAL_DATA in doomsday_prophecies_timeline.html and index.html in sync.
 *
 * Usage:
 *   node scripts/validate_and_sync.mjs --check
 *   node scripts/validate_and_sync.mjs --sync
 *   node scripts/validate_and_sync.mjs --check --check-urls
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const CSV_PATH = path.join(ROOT, "doomsday_prophecies_timeline.csv");
const TIMELINE_HTML_PATH = path.join(ROOT, "doomsday_prophecies_timeline.html");
const INDEX_HTML_PATH = path.join(ROOT, "index.html");

const EXPECTED_HEADERS = [
  "order",
  "id",
  "predicted_date_or_era",
  "sort_year",
  "era",
  "record_type",
  "region",
  "trigger",
  "source_or_prophet",
  "event_or_prediction_title",
  "category",
  "description",
  "status",
  "source_url",
];

const VALID_RECORD_TYPES = new Set([
  "Historical Prediction",
  "Literary / Mythic",
  "Apocryphal / Hoax",
]);

// Lowercase words joined by hyphens, with at least one letter: in links, a bare
// number means an entry's old position (see LEGACY_ENTRY_IDS in the HTML).
const ID_RE = /^(?=.*[a-z])[a-z0-9]+(-[a-z0-9]+)*$/;

function parseCSV(text) {
  const rows = [];
  let cur = "";
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
      i++;
    } else if (ch === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }

  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

function validateAndLoadCSV() {
  const raw = fs.readFileSync(CSV_PATH, "utf8");
  const matrix = parseCSV(raw);
  if (matrix.length < 2) {
    throw new Error("CSV must contain a header row and at least one data row.");
  }

  const headers = matrix[0].map((h) => h.trim());
  if (
    headers.length !== EXPECTED_HEADERS.length ||
    headers.some((h, idx) => h !== EXPECTED_HEADERS[idx])
  ) {
    throw new Error(
      `Unexpected CSV headers.\nExpected: ${EXPECTED_HEADERS.join(",")}\nActual:   ${headers.join(",")}`
    );
  }

  const records = [];
  const rowById = new Map();
  let prevYear = -Infinity;

  for (let rIdx = 1; rIdx < matrix.length; rIdx++) {
    const cells = matrix[rIdx];
    const lineNum = rIdx + 1;

    if (cells.length !== EXPECTED_HEADERS.length) {
      throw new Error(
        `Row ${lineNum}: expected ${EXPECTED_HEADERS.length} columns, found ${cells.length}.`
      );
    }

    const obj = {};
    EXPECTED_HEADERS.forEach((h, i) => {
      obj[h] = cells[i].trim();
    });

    const orderNum = Number(obj.order);
    if (!Number.isInteger(orderNum) || orderNum !== rIdx) {
      throw new Error(
        `Row ${lineNum}: expected order=${rIdx}, found "${obj.order}".`
      );
    }

    if (!ID_RE.test(obj.id)) {
      throw new Error(
        `Row ${lineNum}: id "${obj.id}" must be lowercase words joined by hyphens, e.g. "prophet-hen-of-leeds".`
      );
    }
    if (rowById.has(obj.id)) {
      throw new Error(
        `Row ${lineNum}: id "${obj.id}" is already used in row ${rowById.get(obj.id)}.`
      );
    }
    rowById.set(obj.id, lineNum);

    const sortYear = Number(obj.sort_year);
    if (!Number.isInteger(sortYear)) {
      throw new Error(
        `Row ${lineNum}: sort_year must be an integer, found "${obj.sort_year}".`
      );
    }
    if (sortYear < prevYear) {
      throw new Error(
        `Row ${lineNum}: sort_year ${sortYear} is out of chronological order (previous was ${prevYear}).`
      );
    }
    prevYear = sortYear;

    if (!VALID_RECORD_TYPES.has(obj.record_type)) {
      throw new Error(
        `Row ${lineNum}: invalid record_type "${obj.record_type}".`
      );
    }

    for (const col of EXPECTED_HEADERS) {
      if (!obj[col]) {
        throw new Error(`Row ${lineNum}: empty value in required column "${col}".`);
      }
    }

    try {
      const parsedUrl = new URL(obj.source_url);
      if (parsedUrl.protocol !== "https:") {
        throw new Error("URL must use https://");
      }
    } catch (err) {
      throw new Error(
        `Row ${lineNum}: invalid source_url "${obj.source_url}" (${err.message}).`
      );
    }

    obj.order = orderNum;
    obj.sort_year = sortYear;
    records.push(obj);
  }

  return records;
}

async function checkUrls(records) {
  const uniqueUrls = [...new Set(records.map((r) => r.source_url))];
  console.log(`Checking ${uniqueUrls.length} unique source URLs...`);
  const failures = [];

  for (const url of uniqueUrls) {
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "DoomsdayTimelineValidator/1.0" },
      });
      if (!res.ok) {
        failures.push(`${url} -> HTTP ${res.status}`);
      }
    } catch (err) {
      failures.push(`${url} -> ${err.message}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`URL check failed:\n  - ${failures.join("\n  - ")}`);
  }
  console.log(`All ${uniqueUrls.length} unique source URLs responded OK.`);
}

// Shared links depend on these ids, so renaming or removing one breaks them.
function checkLegacyIds(records) {
  const html = fs.readFileSync(TIMELINE_HTML_PATH, "utf8");
  const match = html.match(/const LEGACY_ENTRY_IDS = (\[[\s\S]*?\]);/);
  if (!match) {
    throw new Error("Could not locate `const LEGACY_ENTRY_IDS = [...];` in doomsday_prophecies_timeline.html");
  }
  const ids = new Set(records.map((r) => r.id));
  const missing = JSON.parse(match[1]).filter((id) => !ids.has(id));
  if (missing.length > 0) {
    throw new Error(
      `These ids are used by links people have shared and must stay in the CSV: ${missing.join(", ")}`
    );
  }
}

const INITIAL_DATA_RE = /^([ \t]*const INITIAL_DATA = )\[[\s\S]*?\];/m;

function syncHtml(records) {
  const html = fs.readFileSync(TIMELINE_HTML_PATH, "utf8");
  if (!INITIAL_DATA_RE.test(html)) {
    throw new Error("Could not locate `const INITIAL_DATA = [...];` in doomsday_prophecies_timeline.html");
  }

  const serialized = JSON.stringify(records);
  const updatedHtml = html.replace(INITIAL_DATA_RE, `$1${serialized};`);
  fs.writeFileSync(TIMELINE_HTML_PATH, updatedHtml, "utf8");
  fs.writeFileSync(INDEX_HTML_PATH, updatedHtml, "utf8");
  console.log(
    `Synced ${records.length} records into doomsday_prophecies_timeline.html and index.html.`
  );
}

function checkHtmlSync(records) {
  const html = fs.readFileSync(TIMELINE_HTML_PATH, "utf8");
  const match = html.match(INITIAL_DATA_RE);
  if (!match) {
    throw new Error("Could not locate `const INITIAL_DATA = [...];` in doomsday_prophecies_timeline.html");
  }

  const embedded = match[0].replace(/^[ \t]*const INITIAL_DATA = /, "").replace(/;$/, "");
  const expected = JSON.stringify(records);
  if (embedded !== expected) {
    throw new Error(
      "Embedded INITIAL_DATA in doomsday_prophecies_timeline.html is out of sync with CSV. Run `node scripts/validate_and_sync.mjs --sync`."
    );
  }

  const indexHtml = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  if (indexHtml !== html) {
    throw new Error(
      "index.html is out of sync with doomsday_prophecies_timeline.html. Run `node scripts/validate_and_sync.mjs --sync`."
    );
  }
  console.log("HTML sync check passed.");
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const doSync = args.has("--sync");
  const doCheck = args.has("--check") || !doSync;
  const doUrlCheck = args.has("--check-urls");

  const records = validateAndLoadCSV();
  console.log(`CSV validation passed (${records.length} records, ${EXPECTED_HEADERS.length} columns).`);

  checkLegacyIds(records);

  if (doUrlCheck) {
    await checkUrls(records);
  }
  if (doSync) {
    syncHtml(records);
  }
  if (doCheck) {
    checkHtmlSync(records);
  }
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
