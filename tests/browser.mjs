#!/usr/bin/env node
/**
 * Checks the page in a real browser. Expected numbers come from the embedded data,
 * so adding entries does not break the tests. Needs Node 22+ and Chrome.
 *
 * Usage:
 *   node tests/browser.mjs            # everything
 *   node tests/browser.mjs quiz       # only tests whose name contains "quiz"
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openChrome, serve, wait } from "../scripts/chrome.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const rows = JSON.parse(html.match(/const INITIAL_DATA = (.*);\r?$/m)[1]);
const images = JSON.parse(html.match(/const IMAGES = (.*);\r?$/m)[1]);
const present = rows.filter((r) => r.sort_year <= Math.max(2026, new Date().getFullYear()));

const tests = [];
const test = (name, body) => tests.push({ name, body });

const server = await serve(ROOT);
const chrome = await openChrome();
const { run } = chrome;
const open = (query = "") =>
  chrome.go(server.url + query, "typeof el !== 'undefined' && el.dataSourceChip?.textContent === 'Live CSV'");
const key = async (name, code = name) => {
  const text = name === "Enter" ? "\r" : undefined;
  await chrome.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, text });
  await chrome.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code });
};
const dialogTitle = () => run("el.modalBackdrop.classList.contains('open') ? el.modalTitle.textContent : null");
const straight = (text) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/–/g, "-");

// ---------------------------------------------------------------- Data and filters
test("shows every entry up to the present", async () => {
  await open();
  assert.equal(await run("filteredRows.length"), present.length);
  assert.match(await run("el.resultsCount.textContent"), new RegExp(`^Showing ${present.length} of ${present.length}`));
});

test("works offline as a local file", async () => {
  await chrome.go(`${pathToFileURL(path.join(ROOT, "doomsday_prophecies_timeline.html"))}`, "typeof el !== 'undefined' && filteredRows.length > 0");
  assert.equal(await run("allRows.length"), rows.length);
});

test("chart bars are drawn in proportion", async () => {
  await open();
  const bars = await run(`[...document.querySelectorAll('#centuryChart button')].map(b => {
    const parts = [...b.querySelectorAll('*')].filter(e => !e.children.length && !e.textContent.trim());
    return [Number(b.textContent.match(/(\\d+)\\s*$/)[1]), parts.reduce((w, e) => w + e.getBoundingClientRect().width, 0), Math.max(...parts.map(e => e.getBoundingClientRect().height))];
  })`);
  assert.ok(bars.length > 4);
  const widest = bars.reduce((a, b) => (b[0] > a[0] ? b : a));
  for (const [count, width, height] of bars) {
    assert.ok(height > 4, "a bar has no height");
    assert.ok(Math.abs(width / widest[1] - count / widest[0]) < 0.08, `bar for ${count} is ${width}px wide`);
  }
});

test("filters, chips and reset", async () => {
  await open("?reg=Africa");
  assert.equal(await run("filteredRows.length"), present.filter((r) => r.region === "Africa").length);
  await run("el.activeFilters.querySelector('[data-clear]').click()");
  assert.equal(await run("filteredRows.length"), present.length);
  await run("el.searchInput.value = 'zzzz'; el.searchInput.dispatchEvent(new Event('input'))");
  assert.equal(await run("filteredRows.length"), 0);
  await run("document.getElementById('emptyResetBtn').click()");
  assert.equal(await run("filteredRows.length"), present.length);
  await run("el.farFutureToggle.click()");
  assert.equal(await run("filteredRows.length"), rows.length);
});

test("the far future starts after the visitor's own year", async () => {
  for (const year of [2027, 2060, 2020]) {
    const { identifier } = await chrome.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `{ const Real = Date; window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.UTC(${year}, 5, 15)])); } }; }`,
    });
    try {
      await open();
      assert.equal(await run("PRESENT_HORIZON_YEAR"), Math.max(2026, year));
      assert.equal(await run("filteredRows.length"), rows.filter((r) => r.sort_year <= Math.max(2026, year)).length);
      assert.doesNotMatch(await run("document.title + document.body.innerText"), /2026\+|2027\+/);
    } finally {
      await chrome.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    }
  }
});

test("filter links from before 2027 still work", async () => {
  const future = rows.filter((r) => r.era === "Far Future").length;
  for (const query of ["?future=1&era=Far+Future+%282027%2B%29", "?future=1&bucket=2027%2B"]) {
    await open(query);
    assert.equal(await run("filteredRows.length"), future, query);
  }
  await open("?bucket=2001-2026");
  assert.equal(await run("filteredRows.length"), present.filter((r) => r.sort_year >= 2001).length);
});

test("map dots do not overlap in any arrangement", async () => {
  await open();
  await run("el.scrubberTrack.scrollIntoView({ behavior: 'instant', block: 'center' })"); // dots spread out once seen
  await chrome.until("mapShown");
  for (const mode of ["log", "linear", "rank"]) {
    await run(`document.querySelector('[data-mode=${mode}]').click()`);
    await wait(300);
    const overlaps = await run(`(() => { const d = [...mapDots.values()].map(x => x.node.getBoundingClientRect());
      let n = 0; d.forEach((a, i) => d.slice(i + 1).forEach(b => {
        if (Math.hypot(a.x - b.x, a.y - b.y) < Math.min(a.width, b.width) - 1) n++; })); return n; })()`);
    assert.equal(overlaps, 0, mode);
  }
});

// ---------------------------------------------------------------- Links
test("every entry link opens its entry", async () => {
  await open();
  for (const row of rows) {
    await run(`openLinkedEntry("${row.id}")`); // without closing first: Chrome allows 200 address changes in 30 seconds
    assert.equal(straight(await dialogTitle()), straight(row.event_or_prediction_title));
    assert.ok((await run("location.search")).includes(`entry=${row.id}`));
  }
});

test("old numbered links still open the same entry", async () => {
  for (const [number, id] of [[1, "assyrian-clay-tablet"], [37, "prophet-hen-of-leeds"], [65, "isaac-newton-2060"], [67, "nostradamus-3797"]]) {
    await open(`?entry=${number}`);
    assert.equal(await run("state.openId"), id);
    assert.ok(await dialogTitle());
  }
  for (const unknown of ["0", "68", "nope", "%3Cimg%3E"]) {
    await open(`?entry=${unknown}`);
    assert.equal(await dialogTitle(), null);
  }
});

test("a link opens its entry even when its filters would hide it", async () => {
  await open("?entry=prophet-hen-of-leeds&reg=Africa");
  assert.equal(await dialogTitle(), "The Prophet Hen of Leeds");
});

// ---------------------------------------------------------------- Dialog
test("dialog shows what happened next, sources and pictures", async () => {
  await open("?entry=botticelli-tribulation");
  const row = rows.find((r) => r.id === "botticelli-tribulation");
  assert.equal(straight(await run("el.modalNextText.textContent")), straight(row.what_happened_next));
  assert.equal(await run("el.modalSourceLink.href"), row.source_url);
  assert.equal(await run("el.modalSecondLink.href"), row.second_source_url);
  await chrome.until("el.modalPicture.querySelector('img')?.naturalWidth > 0", "the picture");
  await run("openLinkedEntry('victorinus')");
  assert.equal(await run("el.modalPicture.childElementCount"), 0);
  assert.ok(await run("el.modalSecond.classList.contains('hidden')"));
});

test("every picture loads at its stated size", async () => {
  await open();
  for (const [id, image] of Object.entries(images)) {
    const size = await run(`new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = "images/${id}.jpg"; })`);
    assert.deepEqual(size, [image.width, image.height], id);
  }
});

test("a missing picture disappears instead of showing as broken", async () => {
  await open("?entry=botticelli-tribulation");
  await run("document.querySelector('.card-thumb img').src = 'images/none.jpg'; el.modalPicture.querySelector('img').src = 'images/none.jpg'");
  await chrome.until("!el.modalPicture.querySelector('img')", "the picture to be removed");
});

test("keyboard: open, move, close, return focus", async () => {
  await open();
  await run("document.querySelector('.card-open').focus()");
  await key("Enter");
  await chrome.until("el.modalBackdrop.classList.contains('open')");
  await key("ArrowRight");
  assert.equal(await run("state.openId"), rows[1].id);
  for (let i = 0; i < 14; i++) {
    await key("Tab");
    assert.ok(await run("document.activeElement === document.body || el.entryModal.contains(document.activeElement)"), "focus left the dialog");
  }
  await key("Escape");
  assert.equal(await dialogTitle(), null);
  assert.ok(await run("document.activeElement.classList.contains('card-open')"));
});

// ---------------------------------------------------------------- Trails and anniversaries
test("every trail plays from first stop to last", async () => {
  await open();
  const trails = await run("TRAILS.map(t => ({ id: t.id, title: t.title, entries: t.entries }))");
  for (const trail of trails) {
    await run(`closeModal(); document.querySelector('[data-trail="${trail.id}"]').click()`);
    const seen = [];
    for (let i = 0; i < trail.entries.length; i++) {
      seen.push(await run("state.openId"));
      assert.equal(await run("el.modalTrail.textContent"), `${trail.title}: stop ${i + 1} of ${trail.entries.length}`);
      if (i < trail.entries.length - 1) await run("el.nextModalBtn.click()");
    }
    assert.deepEqual(seen, trail.entries);
    assert.ok(await run("el.nextModalBtn.disabled"));
  }
  await run("closeModal(); el.activeFilters.querySelector('[data-clear=trail]').click()");
  assert.equal(await run("filteredRows.length"), present.length);
});

test("anniversaries: today, next, and around the new year", async () => {
  await open();
  const at = (y, m, d) => run(`(() => { const n = nextAnniversary(new Date(${y}, ${m - 1}, ${d}, 23, 30)); return [n.row.id, n.days, n.years]; })()`);
  assert.deepEqual(await at(2026, 10, 22), ["great-disappointment", 0, 182]);
  assert.deepEqual(await at(2026, 10, 20), ["great-disappointment", 2, 182]);
  assert.deepEqual(await at(2026, 12, 31), ["y2k-computer-bug", 1, 27]);
});

// ---------------------------------------------------------------- Quiz
test("quiz questions never hint at the answer", async () => {
  await open();
  const questions = await run(`allRows.filter(r => r.record_type !== "Literary / Mythic").map(r => [r.id, sanitizeQuizDate(r), sanitizeQuizTitle(r.event_or_prediction_title), sanitizeQuizClue(r)])`);
  for (const [id, ...parts] of questions) {
    const text = parts.join(" ");
    assert.doesNotMatch(text, /hoax|myth\b|debunk|forge|fake|satir|is said to|claimed\)|apocryph|never wrote|no evidence|allegedly false/i, id);
    assert.match(parts[2], /[.!?]['"]?$/, `${id}: the clue is cut off`);
  }
});

test("quiz can be played to the end", async () => {
  await open();
  await run("startQuiz()");
  for (let i = 0; i < 8; i++) {
    await run("el.quizBody.querySelector('[data-guess]').click()");
    await run("document.querySelector('#quizFeedbackArea .btn-primary').click()");
  }
  assert.match(await run("el.quizBody.textContent"), /You scored \d out of 8/);
});

// ---------------------------------------------------------------- Views, files, motion
test("horizontal and table views", async () => {
  await open();
  for (const [view, selector] of [["horizontal", ".h-card"], ["table", "tbody tr"]]) {
    await run(`document.querySelector('[data-view=${view}].view-btn').click()`);
    assert.equal(await run(`document.querySelectorAll('${selector}').length`), present.length);
    await run(`document.querySelectorAll('${selector}')[3].click()`);
    assert.equal(await run("state.openId"), rows[3].id);
    await run("closeModal()");
  }
});

test("imported CSV cannot inject HTML, and export round-trips", async () => {
  await open();
  assert.ok(await run("JSON.stringify(parseCSV(toCSV(allRows))) === JSON.stringify(allRows)"));
  await run(`(() => { const csv = 'order,sort_year,event_or_prediction_title,description,what_happened_next,source_url,second_source_title,second_source_url\\n1,5,<img src=x onerror=window.bad=1>,<b>x</b>,<img src=x onerror=window.bad=1>,javascript:alert(1),t,javascript:alert(1)';
    const data = new DataTransfer(); data.items.add(new File([csv], "mine.csv")); el.csvInput.files = data.files; el.csvInput.dispatchEvent(new Event("change")); })()`);
  await chrome.until("allRows.length === 1");
  await run("openModal(0)");
  await wait(200);
  assert.equal(await run("window.bad"), undefined);
  assert.ok(await run("el.modalSourceLink.classList.contains('hidden') && el.modalSecond.classList.contains('hidden')"));
  assert.ok(await run("el.trailsPanel.classList.contains('hidden') && el.onThisDay.classList.contains('hidden')"));
  assert.doesNotMatch(await run("location.search"), /entry/);
});

test("respects reduced motion", async () => {
  await open();
  assert.equal(await run("document.documentElement.dataset.motion"), "off");
  await chrome.media("dark", "no-preference");
  await open();
  assert.equal(await run("document.documentElement.dataset.motion"), "on");
  await chrome.media("dark");
});

test("no sideways scrolling at any width", async () => {
  for (const width of [360, 768, 1024, 1440, 1920]) {
    await chrome.size(width, 800, width < 800);
    await open();
    assert.ok(await run("document.documentElement.scrollWidth <= innerWidth"), `${width}px`);
    await run("openModal(0)");
    assert.ok(await run("(() => { const m = document.querySelector('#entryModal .modal-scroll'); return m.scrollWidth <= m.clientWidth; })()"), `dialog at ${width}px`);
  }
  await chrome.size(1440, 900);
});

test("prints dark text on white, whatever the theme", async () => {
  for (const theme of ["dark", "light"]) {
    await chrome.send("Emulation.setEmulatedMedia", {
      media: "print",
      features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }],
    });
    await open();
    const colors = await run(`(() => { const card = document.querySelector(".tl-card"); const rgb = v => v.match(/[\\d.]+/g).map(Number);
      return { card: rgb(getComputedStyle(card).backgroundColor), texts: [".card-desc", ".era-meta", ".era-intro", "#resultsCount"].map(q => rgb(getComputedStyle(document.querySelector(q)).color)) }; })()`);
    const [r, g, b, alpha = 1] = colors.card;
    assert.ok(alpha === 0 || Math.min(r, g, b) > 240, `${theme}: cards print with a dark background`);
    for (const text of colors.texts) assert.ok(contrast(text, [255, 255, 255]) >= 4.5, `${theme}: text prints too faint`);
  }
  await chrome.send("Emulation.setEmulatedMedia", { media: "" });
  await chrome.media("dark");
});

// ---------------------------------------------------------------- Contrast (WCAG AA)
// Compares each visible text color with the pixels that are really behind it.
function decodePng(buffer) {
  let offset = 8, width, height, channels;
  const data = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") [width, height, channels] = [body.readUInt32BE(0), body.readUInt32BE(4), body[9] === 6 ? 4 : 3];
    if (type === "IDAT") data.push(body);
    offset += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y ? out[(y - 1) * stride + x - channels] : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter];
    }
  }
  return { width, height, at: (x, y) => [...out.subarray(y * stride + x * channels, y * stride + x * channels + 3)] };
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

async function checkContrast(label) {
  await wait(700);
  const texts = await run(`(() => { const out = []; const dialog = document.querySelector('.modal-backdrop.open');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const n = walker.currentNode, e = n.parentElement;
      if (!n.textContent.trim() || (dialog && !dialog.contains(e)) || e.closest('[disabled], .map-dot, .scrubber-tooltip, .topbar .brand')) continue;
      const s = getComputedStyle(e); if (s.visibility !== 'visible') continue;
      let opacity = 1; for (let p = e; p; p = p.parentElement) opacity *= getComputedStyle(p).opacity; if (opacity < 0.95) continue;
      // Measure only what is visible: text can be cut off by an ellipsis or by the dialog's edge
      const clips = []; for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') clips.push(p.getBoundingClientRect());
      const range = document.createRange(); range.selectNodeContents(n);
      for (const full of range.getClientRects()) {
        const left = Math.max(full.left, ...clips.map(c => c.left)), right = Math.min(full.right, ...clips.map(c => c.right));
        const q = { left, right, top: full.top, bottom: full.bottom, width: right - left, height: full.height };
        if (clips.some(c => q.top < c.top - 1 || q.bottom > c.bottom + 1) || q.width < 4 || q.top < 66 || q.bottom > innerHeight - 2 || q.left < 0 || q.right > innerWidth) continue;
        const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!hit || !(e.contains(hit) || hit.contains(e))) continue;
        out.push({ text: n.textContent.trim().slice(0, 40), x: q.left, y: q.top, w: q.width, h: q.height, color: s.color.match(/[\\d.]+/g).slice(0, 3).map(Number), size: parseFloat(s.fontSize), weight: +s.fontWeight }); } }
    return out; })()`);
  assert.ok(texts.length > 5, `${label}: found only ${texts.length} texts to check`);
  await run(`(() => { const s = document.createElement('style'); s.id = 'hide-text'; s.textContent = '* { color: transparent !important; text-decoration-color: transparent !important; } input::placeholder { color: transparent !important; } *, *::before, *::after { transition: none !important; }'; document.head.append(s); })()`);
  await wait(150);
  const image = decodePng(await chrome.screenshot());
  await run("document.getElementById('hide-text').remove()");
  for (const t of texts) {
    let worst = 99;
    for (let x = Math.ceil(t.x); x < t.x + t.w && x < image.width; x += 3)
      for (let y = Math.ceil(t.y + 2); y < t.y + t.h - 2 && y < image.height; y += 3) worst = Math.min(worst, contrast(t.color, image.at(x, y)));
    const needed = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700) ? 3 : 4.5;
    assert.ok(worst >= needed, `${label}: "${t.text}" has contrast ${worst.toFixed(2)}, needs ${needed}`);
  }
}

for (const theme of ["dark", "light"]) {
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
    test(`contrast: ${theme}, ${width}px`, async () => {
      await chrome.size(width, height, mobile);
      await chrome.media(theme);
      await open();
      await checkContrast("header");
      for (const selector of ["#mapPanel", ".discover", "#era-medieval", "#era-19th-century", "#outro", ".footer"]) {
        await run(`document.querySelector('${selector}').scrollIntoView({ behavior: 'instant' }); window.scrollBy({ top: -80, behavior: 'instant' })`);
        await checkContrast(selector);
      }
      await run("startTrail('empire')");
      await checkContrast("entry dialog");
      await run("el.entryModal.querySelector('.modal-scroll').scrollTop = 9999");
      await checkContrast("end of the entry dialog");
      await run("closeModal(); startQuiz(); el.quizBody.querySelector('[data-guess]').click()");
      await checkContrast("quiz");
      await chrome.media("dark");
      await chrome.size(1440, 900);
    });
  }
}

// ---------------------------------------------------------------- Run
const only = process.argv[2]?.toLowerCase();
let failed = 0;
try {
  await chrome.size(1440, 900);
  await chrome.media("dark");
  for (const { name, body } of tests.filter((t) => !only || t.name.toLowerCase().includes(only))) {
    chrome.errors.length = 0;
    try {
      await body();
      assert.deepEqual(chrome.errors, [], "errors on the page");
      console.log(`ok    ${name}`);
    } catch (err) {
      failed++;
      console.log(`FAIL  ${name}\n      ${err.message.split("\n").slice(0, 8).join("\n      ")}`);
      await chrome.size(1440, 900);
      await chrome.media("dark");
    }
  }
} finally {
  await chrome.close();
  server.close();
}
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
