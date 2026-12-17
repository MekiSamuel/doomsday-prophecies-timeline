#!/usr/bin/env node
/**
 * Builds the published site into _site/: the page, its data and pictures, plus one
 * readable page per entry (e/<id>/) with its own preview card, a list of them all and a sitemap.
 * GitHub Actions runs this on every deploy. Needs Node 22+ and Chrome.
 *
 * Usage: node scripts/build_site.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openChrome } from "./chrome.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "_site");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

const embedded = (name) => JSON.parse(html.match(new RegExp(`const ${name} = (.*);\\r?$`, "m"))[1]);
const entries = embedded("INITIAL_DATA");
const images = embedded("IMAGES");
const siteUrl = html.match(/const SITE_URL = "([^"]+)"/)[1];
const fonts = html.match(/@font-face\s*\{[^}]*\}/g).join("\n");

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const curly = (text) =>
  String(text)
    .replace(/(^|[\s(])"/g, "$1“").replace(/"/g, "”")
    .replace(/(^|[\s(“])'/g, "$1‘").replace(/'/g, "’");
const show = (text) => escape(curly(text));

const TYPE_COLORS = {
  "Historical Prediction": "#ffc566",
  "Literary / Mythic": "#5fd9cf",
  "Apocryphal / Hoax": "#ff8fa8",
};

function cardHtml(entry) {
  const title = entry.event_or_prediction_title;
  const size = title.length > 44 ? 62 : title.length > 28 ? 72 : 84;
  const picture = images[entry.id]
    ? `<img src="${pathToFileURL(path.join(ROOT, "images", `${entry.id}.jpg`))}" alt="">`
    : `<div class="eclipse"></div>`;
  return `<!DOCTYPE html><meta charset="utf-8"><style>${fonts}
    * { box-sizing: border-box; margin: 0; }
    body { display: grid; grid-template-columns: 1fr 440px; width: 1200px; height: 630px; overflow: hidden;
      background: #070912; color: #f3efe6; font-family: "Segoe UI", system-ui, "Noto Sans", "DejaVu Sans", sans-serif; }
    .text { display: flex; flex-direction: column; padding: 62px 48px 54px 64px; }
    .when { color: ${TYPE_COLORS[entry.record_type]}; font-size: 31px; font-weight: 600; line-height: 1.3; }
    h1 { margin-top: 16px; font: 400 ${size}px/1.08 "Caslon Numerals", "Fell Canon", Georgia, serif; text-wrap: balance; }
    .site { margin-top: auto; color: #9ba5bc; font-size: 25px; line-height: 1.35; }
    .side { position: relative; overflow: hidden; background: #0a0d19; }
    img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
    .eclipse { position: absolute; inset: 50% auto auto 50%; width: 270px; height: 270px; border-radius: 50%; background: #04050b;
      transform: translate(-50%, -50%); box-shadow: 0 0 0 3px #ffe2b0, 0 0 34px 10px #f5a524, 0 0 130px 50px rgba(245, 165, 36, 0.35); }
  </style><div class="text"><p class="when">${show(entry.predicted_date_or_era)}</p><h1>${show(title)}</h1>
  <p class="site">The world has been ending for 4,000 years.</p></div><div class="side">${picture}</div>`;
}

const PAGE_CSS = `${fonts}
:root { color-scheme: dark; --bg: #070912; --panel: #0f1322; --line: rgba(158, 172, 214, 0.3); --text: #f3efe6; --body: #c6cbda; --muted: #9ba5bc; --accent: #ffc566; }
@media (prefers-color-scheme: light) {
  :root { color-scheme: light; --bg: #f4f5fa; --panel: #fff; --line: rgba(36, 48, 92, 0.3); --text: #1b2140; --body: #3b4464; --muted: #535c79; --accent: #8f4e00; }
}
@media print {
  :root { color-scheme: light; --bg: #fff; --panel: #fff; --line: #999; --text: #000; --body: #222; --muted: #444; --accent: #222; }
  .home, .open, .nearby { display: none !important; }
}
* { box-sizing: border-box; margin: 0; }
body { max-width: 720px; margin: 0 auto; padding: 28px 20px 64px; background: var(--bg); color: var(--body); font: 18px/1.65 system-ui, "Segoe UI", sans-serif; overflow-wrap: break-word; }
a { color: var(--accent); text-underline-offset: 3px; }
a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
h1 { margin: 6px 0 4px; color: var(--text); font: 400 clamp(36px, 8vw, 56px)/1.08 "Caslon Numerals", "Fell Canon", Georgia, serif; text-wrap: balance; }
h2 { margin: 34px 0 8px; color: var(--text); font: 400 27px/1.2 "Caslon Numerals", "Fell Canon", Georgia, serif; }
p { margin-top: 14px; }
ul { margin-top: 10px; padding-left: 22px; }
.home { margin: 0 0 36px; font-size: 16px; }
.when { color: var(--accent); font-weight: 600; }
.facts { color: var(--muted); font-size: 16px; }
figure { margin: 26px 0 6px; }
img { display: block; width: auto; max-width: 100%; height: auto; max-height: 560px; border-radius: 10px; }
figcaption { margin-top: 8px; color: var(--muted); font-size: 14.5px; }
.open { display: inline-block; margin-top: 18px; padding: 11px 18px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); font-weight: 600; text-decoration: none; }
.nearby { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 24px; margin-top: 44px; padding-top: 18px; border-top: 1px solid var(--line); font-size: 16px; }
`;

const SITE_NAME = "The world has been ending for 4,000 years";
// "</" inside a script could end it early
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

// A readable page for each entry: what shared links open and what search engines list
function entryPage(entry, previous, next) {
  const title = show(entry.event_or_prediction_title);
  const description = show(entry.description);
  const url = `${siteUrl}e/${entry.id}/`;
  const image = images[entry.id];
  const sources = [[entry.source_url, new URL(entry.source_url).hostname.replace(/^(www|en)\./, "")]];
  if (entry.second_source_url) sources.push([entry.second_source_url, entry.second_source_title]);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} (${show(entry.predicted_date_or_era)}) | Doomsday Prophecies Timeline</title>
  <meta name="description" content="${description}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${url}card.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title}, ${show(entry.predicted_date_or_era)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${url}">
  <link rel="stylesheet" href="../style.css">
  ${jsonLd({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: entry.event_or_prediction_title,
    description: entry.description,
    image: `${url}card.jpg`,
    url,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: siteUrl },
    citation: sources.map(([href]) => href),
  })}
</head>
<body>
  <p class="home"><a href="../../">${SITE_NAME}</a></p>
  <main>
    <p class="when">${show(entry.predicted_date_or_era)}</p>
    <h1>${title}</h1>
    <p class="facts">${show(entry.source_or_prophet)} · ${show(entry.region)} · ${show(entry.record_type)}</p>
    ${image ? `<figure><img src="../../images/${entry.id}.jpg" alt="${show(image.alt)}" width="${image.width}" height="${image.height}">
      <figcaption>${show(image.caption)}. <a href="${escape(image.source)}">${escape(image.license)}</a></figcaption></figure>` : ""}
    <p>${description}</p>
    <h2>What happened next</h2>
    <p>${show(entry.what_happened_next)}</p>
    <h2>Sources</h2>
    <ul>${sources.map(([href, name]) => `<li><a href="${escape(href)}">${show(name)}</a></li>`).join("")}</ul>
    <p><a class="open" href="../../?entry=${entry.id}">See it on the timeline</a></p>
  </main>
  <nav class="nearby" aria-label="Nearby entries">
    ${previous ? `<span>Before: <a href="../${previous.id}/">${show(previous.event_or_prediction_title)}</a></span>` : ""}
    ${next ? `<span>After: <a href="../${next.id}/">${show(next.event_or_prediction_title)}</a></span>` : ""}
    <span><a href="../">All entries</a></span>
  </nav>
</body>
</html>
`;
}

function listPage() {
  const eras = [...new Set(entries.map((e) => e.era))];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>All ${entries.length} entries | Doomsday Prophecies Timeline</title>
  <meta name="description" content="Every doomsday prediction, myth and hoax on the timeline, from oldest to newest.">
  <link rel="canonical" href="${siteUrl}e/">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <p class="home"><a href="../">${SITE_NAME}</a></p>
  <main>
    <h1>All ${entries.length} entries</h1>
    ${eras.map((era) => `<h2>${show(era)}</h2>
    <ul>${entries.filter((e) => e.era === era).map((e) => `<li><a href="${e.id}/">${show(e.event_or_prediction_title)}</a>, ${show(e.predicted_date_or_era)}</li>`).join("\n    ")}</ul>`).join("\n    ")}
  </main>
</body>
</html>
`;
}

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "e/", ...entries.map((e) => `e/${e.id}/`)].map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`).join("\n")}
</urlset>
`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "docs"), { recursive: true });
for (const file of ["index.html", "doomsday_prophecies_timeline.html", "doomsday_prophecies_timeline.csv", "docs/preview.png"]) {
  fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
}
fs.cpSync(path.join(ROOT, "images"), path.join(OUT, "images"), { recursive: true });

fs.mkdirSync(path.join(OUT, "e"));
fs.writeFileSync(path.join(OUT, "e", "style.css"), PAGE_CSS);
fs.writeFileSync(path.join(OUT, "e", "index.html"), listPage());
fs.writeFileSync(path.join(OUT, "sitemap.xml"), sitemap());

const chrome = await openChrome();
const draft = path.join(OUT, "card.html");
try {
  await chrome.size(1200, 630);
  for (const [i, entry] of entries.entries()) {
    const dir = path.join(OUT, "e", entry.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), entryPage(entry, entries[i - 1], entries[i + 1]));
    fs.writeFileSync(draft, cardHtml(entry));
    await chrome.go(`${pathToFileURL(draft)}?${entry.id}`);
    await chrome.run("Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]).then(() => true)");
    const overflows = await chrome.run("document.querySelector('.text').scrollHeight > 630");
    if (overflows) throw new Error(`The title of "${entry.id}" does not fit on its share card.`);
    fs.writeFileSync(path.join(dir, "card.jpg"), await chrome.screenshot({ format: "jpeg", quality: 82 }));
  }
} finally {
  await chrome.close();
  fs.rmSync(draft, { force: true });
}
// Every link and picture inside the site must lead to a file that exists
for (const dir of ["e", ...entries.map((e) => `e/${e.id}`)]) {
  const page = fs.readFileSync(path.join(OUT, dir, "index.html"), "utf8");
  for (const [, link] of page.matchAll(/(?:href|src)="(?!https:)([^"]+)"/g)) {
    const file = path.join(OUT, dir, link.split("?")[0]);
    const found = link.split("?")[0].endsWith("/") ? path.join(file, "index.html") : file;
    if (!fs.existsSync(found)) throw new Error(`${dir}/index.html links to ${link}, which does not exist.`);
  }
}
console.log(`Built _site with ${entries.length} entry pages and share cards.`);
