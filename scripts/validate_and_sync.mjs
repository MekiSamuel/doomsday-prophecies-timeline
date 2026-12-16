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
const IMAGES_DIR = path.join(ROOT, "images");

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
  "what_happened_next",
  "anniversary",
  "source_url",
  "second_source_title",
  "second_source_url",
];

// Every other column must be filled in
const OPTIONAL_COLUMNS = new Set(["anniversary", "second_source_title", "second_source_url"]);

const VALID_RECORD_TYPES = new Set([
  "Historical Prediction",
  "Literary / Mythic",
  "Apocryphal / Hoax",
]);

// Lowercase words joined by hyphens, with at least one letter: in links, a bare
// number means an entry's old position (see LEGACY_ENTRY_IDS in the HTML).
const ID_RE = /^(?=.*[a-z])[a-z0-9]+(-[a-z0-9]+)*$/;

function isMonthDay(text) {
  if (!/^\d\d-\d\d$/.test(text)) return false;
  const [month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(2000, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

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
      if (!obj[col] && !OPTIONAL_COLUMNS.has(col)) {
        throw new Error(`Row ${lineNum}: empty value in required column "${col}".`);
      }
    }

    for (const col of ["source_url", "second_source_url"]) {
      if (!obj[col]) continue;
      try {
        const parsedUrl = new URL(obj[col]);
        if (parsedUrl.protocol !== "https:") {
          throw new Error("URL must use https://");
        }
      } catch (err) {
        throw new Error(`Row ${lineNum}: invalid ${col} "${obj[col]}" (${err.message}).`);
      }
    }
    if (Boolean(obj.second_source_title) !== Boolean(obj.second_source_url)) {
      throw new Error(`Row ${lineNum}: second_source_title and second_source_url must be filled in together.`);
    }
    if (obj.anniversary && !isMonthDay(obj.anniversary)) {
      throw new Error(`Row ${lineNum}: anniversary must be a real date written MM-DD, found "${obj.anniversary}".`);
    }

    obj.order = orderNum;
    obj.sort_year = sortYear;
    records.push(obj);
  }

  return records;
}

// Sites that answer scripts with "forbidden" or "too many requests" are up, just not for us.
const BLOCKED_STATUSES = new Set([401, 403, 405, 429]);

async function requestUrl(url) {
  for (let attempt = 1; ; attempt++) {
    let problem;
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "User-Agent": "DoomsdayTimelineValidator/1.0" },
        signal: AbortSignal.timeout(30000),
      });
      await res.body?.cancel();
      if (res.ok) return { state: "ok" };
      if (BLOCKED_STATUSES.has(res.status)) return { state: "blocked", problem: `HTTP ${res.status}` };
      problem = `HTTP ${res.status}`;
    } catch (err) {
      problem = err.cause?.code || err.message;
    }
    if (attempt === 3) return { state: "failed", problem };
    await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
  }
}

async function checkUrls(records, images) {
  const urls = records.flatMap((r) => [r.source_url, r.second_source_url]);
  const uniqueUrls = [...new Set([...urls, ...Object.values(images).map((i) => i.source)].filter(Boolean))];
  console.log(`Checking ${uniqueUrls.length} unique links...`);
  const found = { ok: [], blocked: [], failed: [] };

  for (const url of uniqueUrls) {
    const { state, problem } = await requestUrl(url);
    found[state].push(`${url} -> ${problem}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (found.blocked.length > 0) {
    console.log(`Could not check ${found.blocked.length} links, because the site refuses automated visits:\n  - ${found.blocked.join("\n  - ")}`);
  }
  if (found.failed.length > 0) {
    throw new Error(`These links are broken:\n  - ${found.failed.join("\n  - ")}`);
  }
  console.log(`${found.ok.length} links responded OK, and none are broken.`);
}

function loadImages(records) {
  const images = JSON.parse(fs.readFileSync(path.join(IMAGES_DIR, "images.json"), "utf8"));
  const ids = new Set(records.map((r) => r.id));
  for (const [id, image] of Object.entries(images)) {
    if (!ids.has(id)) throw new Error(`images.json: no entry has the id "${id}".`);
    if (!fs.existsSync(path.join(IMAGES_DIR, `${id}.jpg`))) throw new Error(`images/${id}.jpg is missing.`);
    for (const key of ["alt", "caption", "license", "source", "width", "height"]) {
      if (!image[key]) throw new Error(`images.json: "${id}" has no ${key}.`);
    }
  }
  for (const file of fs.readdirSync(IMAGES_DIR)) {
    if (file.endsWith(".jpg") && !images[file.slice(0, -4)]) {
      throw new Error(`images/${file} has no description or credit in images.json.`);
    }
  }
  return images;
}

// Guided trails name entries by id and must list them in date order.
function checkTrails(records) {
  const html = fs.readFileSync(TIMELINE_HTML_PATH, "utf8");
  const order = new Map(records.map((r) => [r.id, r.order]));
  const block = html.match(/const TRAILS = \[([\s\S]*?)\n    \];/);
  const trails = block ? [...block[1].matchAll(/entries: (\[[^\]]*\])/g)].map((m) => JSON.parse(m[1])) : [];
  if (trails.length === 0) throw new Error("Could not read `const TRAILS` in doomsday_prophecies_timeline.html");
  for (const trail of trails) {
    trail.forEach((id, i) => {
      if (!order.has(id)) throw new Error(`TRAILS: no entry has the id "${id}".`);
      if (i > 0 && order.get(id) <= order.get(trail[i - 1])) throw new Error(`TRAILS: "${id}" is out of date order.`);
    });
  }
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

// The two generated lines in the page
const GENERATED = [
  { name: "INITIAL_DATA", re: /^([ \t]*const INITIAL_DATA = )(\[.*\]);(?=\r?$)/m },
  { name: "IMAGES", re: /^([ \t]*const IMAGES = )(\{.*\});(?=\r?$)/m },
];

// "</" inside a script could end it early
const serialize = (value) => JSON.stringify(value).replace(/<\//g, "<\\/");

function withGenerated(html, records, images) {
  const values = { INITIAL_DATA: serialize(records), IMAGES: serialize(images) };
  return GENERATED.reduce((text, { name, re }) => {
    if (!re.test(text)) throw new Error(`Could not locate \`const ${name} = ...;\` in doomsday_prophecies_timeline.html`);
    return text.replace(re, (_, start) => `${start}${values[name]};`);
  }, html);
}

function syncHtml(records, images) {
  const html = withGenerated(fs.readFileSync(TIMELINE_HTML_PATH, "utf8"), records, images);
  fs.writeFileSync(TIMELINE_HTML_PATH, html, "utf8");
  fs.writeFileSync(INDEX_HTML_PATH, html, "utf8");
  console.log(
    `Synced ${records.length} records and ${Object.keys(images).length} pictures into doomsday_prophecies_timeline.html and index.html.`
  );
}

function checkHtmlSync(records, images) {
  const html = fs.readFileSync(TIMELINE_HTML_PATH, "utf8");
  if (withGenerated(html, records, images) !== html) {
    throw new Error(
      "The data embedded in doomsday_prophecies_timeline.html is out of date. Run `node scripts/validate_and_sync.mjs --sync`."
    );
  }
  if (fs.readFileSync(INDEX_HTML_PATH, "utf8") !== html) {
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
  checkTrails(records);
  const images = loadImages(records);

  if (doUrlCheck) {
    await checkUrls(records, images);
  }
  if (doSync) {
    syncHtml(records, images);
  }
  if (doCheck) {
    checkHtmlSync(records, images);
  }
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
