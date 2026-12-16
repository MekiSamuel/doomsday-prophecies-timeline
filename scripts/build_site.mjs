#!/usr/bin/env node
/**
 * Builds the published site into _site/: the page, its data and pictures, plus one
 * small page per entry (e/<id>/) with its own title and preview card for shared links.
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

function entryPage(entry) {
  const title = show(entry.event_or_prediction_title);
  const description = show(entry.description);
  const url = `${siteUrl}e/${entry.id}/`;
  const target = `../../?entry=${entry.id}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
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
  <script>location.replace("${target}");</script>
  <noscript><meta http-equiv="refresh" content="0; url=${target}"></noscript>
</head>
<body>
  <h1>${title}</h1>
  <p>${description}</p>
  <p><a href="${target}">Read this entry on the timeline</a></p>
</body>
</html>
`;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "docs"), { recursive: true });
for (const file of ["index.html", "doomsday_prophecies_timeline.html", "doomsday_prophecies_timeline.csv", "docs/preview.png"]) {
  fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
}
fs.cpSync(path.join(ROOT, "images"), path.join(OUT, "images"), { recursive: true });

const chrome = await openChrome();
const draft = path.join(OUT, "card.html");
try {
  await chrome.size(1200, 630);
  for (const entry of entries) {
    const dir = path.join(OUT, "e", entry.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), entryPage(entry));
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
console.log(`Built _site with ${entries.length} entry pages and share cards.`);
