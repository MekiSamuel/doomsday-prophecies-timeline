# Doomsday Prophecies & Apocalyptic Myths Timeline

An interactive, self-contained HTML timeline and chronological CSV dataset tracking recorded doomsday predictions, ancient apocalyptic literature, and debunked end-of-the-world myths from **2800 BCE (claimed) through 2026 CE**, plus a few far-future predictions.

**[View the live timeline](https://mekisamuel.github.io/doomsday-prophecies-timeline/)**

[![Timeline preview showing summary stats and the timeline density map](./docs/preview.png)](https://mekisamuel.github.io/doomsday-prophecies-timeline/)

## Features
- Timeline, horizontal and table views in light and dark themes
- Search, plus filters for era, category, region, trigger and record type
- Density map with rank-spaced, true-time and log scales
- Clickable charts by century, category, trigger and region
- Links that preserve your filters and the open entry
- "Fact or Hoax?" quiz
- CSV import and export
- Works offline: open the HTML file directly in a browser

## Files
- [`doomsday_prophecies_timeline.csv`](./doomsday_prophecies_timeline.csv): the dataset (67 entries, 13 columns). Each entry has a source link and a `record_type` of `Historical Prediction`, `Literary / Mythic` or `Apocryphal / Hoax`.
- [`doomsday_prophecies_timeline.html`](./doomsday_prophecies_timeline.html): the timeline page, with a copy of the dataset embedded for offline use.
- [`index.html`](./index.html): a generated copy of the timeline page, served at the site root. Don't edit it directly.
- [`scripts/validate_and_sync.mjs`](./scripts/validate_and_sync.mjs): validates the CSV and updates both HTML files.

## Updating the timeline
After editing the CSV or `doomsday_prophecies_timeline.html`, run this (Node 18+, nothing to install):

```sh
node scripts/validate_and_sync.mjs --sync
```

Commit the regenerated HTML files along with your change. GitHub Actions runs the same script with `--check` on pushes to `main` and on pull requests, and fails if the CSV is invalid or the files are out of sync.
