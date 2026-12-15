# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A CSV dataset of doomsday predictions plus a self-contained vanilla HTML/CSS/JS page that visualizes it, hosted on GitHub Pages at https://mekisamuel.github.io/doomsday-prophecies-timeline/. There is no package.json, dependency, build step, linter or test framework. The only tooling is one Node script (Node 18+, built-ins only), which CI runs with `--check` on pushes to `main` and on PRs. Pages deploys `main` directly, independent of that check.

## Commands

```sh
node scripts/validate_and_sync.mjs --check        # validate CSV; verify embedded data and index.html match (default)
node scripts/validate_and_sync.mjs --sync         # validate CSV, then rewrite embedded data and index.html
node scripts/validate_and_sync.mjs --check-urls   # also request every source_url (network, sequential)
```

To view the page, open `doomsday_prophecies_timeline.html` directly (uses embedded data), or serve the repo root over HTTP with any static server to exercise the live-CSV path. Check both when changing data loading.

## Source of truth and generated content

- `doomsday_prophecies_timeline.csv` is the source of truth for data.
- `doomsday_prophecies_timeline.html` is the source of truth for the UI. Its single-line `const INITIAL_DATA = [...]` is generated from the CSV; don't hand-edit it.
- `index.html` is a byte-for-byte copy of the timeline HTML, written by `--sync`. Never edit it directly.

Run `--sync` after editing **either** the CSV or the timeline HTML, or `--check` will fail.

The page renders `INITIAL_DATA` first. Over HTTP(S), `loadLiveCsvIfHttp()` then fetches the CSV and re-renders, so stale embedded data is hidden when served and only shows up under `file://` or if the fetch fails.

## CSV rules (enforced by the script)

- The 13 columns must match `EXPECTED_HEADERS` exactly, and every cell must be non-empty.
- `order` is 1..N with no gaps, and `sort_year` is an integer (negative = BCE) that never decreases. Inserting a row mid-file means renumbering every later row, which also changes what existing `?entry=<order>` deep links point to.
- `record_type` is one of `Historical Prediction`, `Literary / Mythic`, `Apocryphal / Hoax`. These exact strings are also hardcoded in the page (styling, filter pills, stats, quiz).
- `source_url` must be `https://`.

Adding or renaming a column touches several places: `EXPECTED_HEADERS` in the script, plus `cols` in `toCSV()`, the defaults in `parseCSV()`, and the search haystack in `applyFilters()` in the HTML. The script and page each have their own `parseCSV`; keep their parsing behaviour consistent.

## Page architecture

All JS is in one inline script at the bottom of the HTML:

- **Data flow:** `allRows` (embedded, live or user-imported CSV) → `getActiveUniverse()` (drops rows after `PRESENT_HORIZON_YEAR` unless the far-future toggle is on) → `applyFilters()` → `filteredRows` → render functions.
- **State:** a single `state` object. Handlers mutate it and call `applyFilters()`, which re-renders the charts, scrubber, era bar and timeline and then updates the URL. `renderStats()` is separate and must be called when `allRows` or the far-future toggle changes.
- **Deep links:** a new filter needs support in `syncUrlState()`, `readUrlState()`, `syncControlElementsFromState()`/`populateDropdowns()`, the `isFiltered` check and the reset handler.
- **Modal:** `openModal(idx)` takes an index into `filteredRows`, whereas `state.openOrder` and the URL use the row's `order`.
- **Horizon year:** 2026 appears in `PRESENT_HORIZON_YEAR` but is also hardcoded in the `CENTURY_BUCKETS` ids/labels and in page copy.
- **Quiz:** `sanitizeQuizTitle()` and `sanitizeQuizClue()` strip wording that gives away the answer (e.g. a trailing "Myth" or "Hoax"). Check them when adding hoax entries.
- CSV values, including user-imported ones, are rendered through `innerHTML`: use `escapeHtml()` for text and `isSafeHttpUrl()` for links.
- Colors are CSS variables with dark defaults on `:root` and overrides under `html[data-theme="light"]`; update both themes.

`docs/preview.png` (1200×630) is used by both the README and the `og:image` tag; retake it after significant visual changes.
