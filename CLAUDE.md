# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A CSV dataset of doomsday predictions plus a self-contained vanilla HTML/CSS/JS page that visualizes it, hosted on GitHub Pages at https://mekisamuel.github.io/doomsday-prophecies-timeline/. There is no package.json, dependency, build step, linter or test framework. Tooling is a few Node scripts using built-ins only (Node 22+ for those that drive Chrome). `.github/workflows/site.yml` validates and browser-tests every PR, and on `main` publishes `_site/` to Pages only if both pass (Pages source must be "GitHub Actions"). `links.yml` checks links monthly.

## Commands

```sh
node scripts/validate_and_sync.mjs --check        # validate CSV; verify embedded data and index.html match (default)
node scripts/validate_and_sync.mjs --sync         # validate CSV, then rewrite embedded data and index.html
node scripts/validate_and_sync.mjs --check-urls   # also request every source and picture link (network, sequential)
node tests/browser.mjs [name filter]              # test the page in headless Chrome (CHROME_PATH to override)
node scripts/build_site.mjs                       # build _site/ with share pages and cards (git-ignored)
```

To view the page, open `doomsday_prophecies_timeline.html` directly (uses embedded data), or serve the repo root over HTTP with any static server to exercise the live-CSV path. Check both when changing data loading.

## Source of truth and generated content

- `doomsday_prophecies_timeline.csv` is the source of truth for data.
- `doomsday_prophecies_timeline.html` is the source of truth for the UI. Its single-line `const INITIAL_DATA = [...]` and `const IMAGES = {...}` are generated from the CSV and `images/images.json`; don't hand-edit them.
- `index.html` is a byte-for-byte copy of the timeline HTML, written by `--sync`. Never edit it directly.

Run `--sync` after editing the CSV, `images/images.json` **or** the timeline HTML, or `--check` will fail.

The page renders `INITIAL_DATA` first. Over HTTP(S), `loadLiveCsvIfHttp()` then fetches the CSV and re-renders if it differs, so stale embedded data is hidden when served and only shows up under `file://` or if the fetch fails.

## CSV rules (enforced by the script)

- The 18 columns must match `EXPECTED_HEADERS` exactly, and every cell must be non-empty except `anniversary`, `second_source_title` and `second_source_url`.
- `anniversary` (MM-DD) drives "On this day". Leave it blank for dates of mass deaths.
- `what_happened_next` must be supported by the entry's sources.
- `order` is 1..N with no gaps, and `sort_year` is an integer (negative = BCE) that never decreases. Inserting a row mid-file means renumbering every later row.
- `id` is a unique, permanent slug (lowercase, hyphenated, at least one letter) used in `?entry=<id>` links. Never rename, remove or reuse one, even if the title changes. Numeric links from before ids existed resolve through `LEGACY_ENTRY_IDS` in the HTML: never edit that list. The script fails if one of its ids leaves the CSV, but cannot detect renames of ids added later.
- `record_type` is one of `Historical Prediction`, `Literary / Mythic`, `Apocryphal / Hoax`. These exact strings are also hardcoded in the page (styling, filter pills, stats, quiz).
- `source_url` and `second_source_url` must be `https://`.

Adding or renaming a column touches several places: `EXPECTED_HEADERS` in the script, plus `cols` in `toCSV()`, the defaults in `parseCSV()`, and the search haystack in `applyFilters()` in the HTML. The script and page each have their own `parseCSV`; keep their parsing behaviour consistent.

## Page architecture

All CSS is in one `<style>` block (a second one holds the two embedded font subsets) and all JS is in one inline script at the bottom of the HTML. Nothing may load from another host: the page has to work offline from `file://`.

- **Data flow:** `allRows` (embedded, live or user-imported CSV) → `getActiveUniverse()` (drops rows after `PRESENT_HORIZON_YEAR` unless the far-future toggle is on) → `applyFilters()` → `filteredRows` → render functions.
- **State:** a single `state` object. Handlers mutate it and call `applyFilters()`, which re-renders the filter chips, charts, map, era list and timeline and then updates the URL. `renderStats()` is separate and must be called when `allRows` or the far-future toggle changes.
- **Adding a filter:** update `FILTER_LABELS` (drives the chips, `isFiltered()` and reset), `applyFilters()`, `syncUrlState()`, `readUrlState()` and, for a dropdown, `populateDropdowns()`.
- **CSV values used as keys:** `ERAS` maps each `era` to its introduction, short label and sky colors, and `TRIGGER_ICONS` maps each `trigger` to an SVG `<symbol>`. Unknown values fall back safely, but a new era or trigger in the CSV should be added to both. Era introductions state facts taken from that era's rows, so update them together.
- **Trails:** `TRAILS` lists entry ids in date order (the script checks this). An active trail is an ordinary filter (`state.trail`) that also ignores the far-future toggle.
- **Pictures:** `images/<id>.jpg` plus an entry in `images/images.json`; only public-domain or CC0. A picture that fails to load removes itself, so the page still works as a single file.
- **Entry pages:** Copy Link gives `SITE_URL/e/<id>/`, a readable page that exists only in the built site. `build_site.mjs` writes these, the list at `e/`, their shared `e/style.css` and `sitemap.xml`. They do not redirect, so search engines can list them; keep it that way.
- **Entry dialog:** `openModal(idx)` takes an index into `filteredRows`, whereas `state.openId` and the URL use the row's `id` (null for imported CSVs without ids). `openLinkedEntry()` opens an entry from a link and clears filters that would hide it. `openDialog()`/`closeDialog()` make the rest of the page `inert` and restore focus; any new top-level element belongs in `behindDialog()`.
- **Map:** `renderScrubber()` keeps its dots between renders (`mapDots`, keyed by `order`) so they animate between layouts. The URL values `log`, `linear` and `rank` mean "Recent years stretched" (a power curve, the default), "To scale" and "By era".
- **Reading position:** `measureRows()` caches offsets and `updateReading()` uses them for the year counter, spine, lit symbols, current era and sky tint. Anything that changes the timeline's layout must lead to a new `measureRows()` (a `ResizeObserver` on `#page` covers most cases).
- **Horizon year:** `PRESENT_HORIZON_YEAR` is the visitor's current year (never below 2026). Don't write the current year into page copy, era names or filter ids. `RENAMED_FILTERS` keeps links from before that change working.
- **Quiz:** `sanitizeQuizTitle()`, `sanitizeQuizClue()` and `sanitizeQuizDate()` remove wording that reveals the answer or misleads. Check all three when adding or editing hoaxes.
- CSV values, including user-imported ones, are rendered through `innerHTML`: use `show()` (curly quotes plus escaping) or `escapeHtml()` for text and `isSafeHttpUrl()` for links.

### Visual system

- **Themes:** dark is the night of the eclipse, light is the morning after. Colors are CSS variables on `:root` with overrides under `html[data-theme="light"]`; update both. `--mark-*` colors are for data marks only and were checked for color-blind separation as a set; use the matching `--*-text` for text.
- **Eclipse:** `eclipse.place(offset)` derives every layer from the moon's distance from the sun (0 = totality). Page load, theme switch and scrolling only change that number. The corona is painted once per theme into two canvases in short slices, then only rotated by CSS.
- **Motion:** `data-motion="on|off"` on `<html>` is set in the head script from a saved choice or the device's reduced-motion setting. CSS stops everything under `html[data-motion="off"]`; JS must check `motionOff()` before animating and use `scrollMode()` for scrolling. If animations seem to be missing, check the operating system's reduced-motion setting first.
- **Stars** are skipped where text sits directly on the sky (`quiet` areas in `ambient`), because they read as stray punctuation.

`docs/preview.png` (1200×630) is used by both the README and the `og:image` tag; retake it after significant visual changes. `IMPROVEMENTS.md` lists finished work and ideas for what to do next.
