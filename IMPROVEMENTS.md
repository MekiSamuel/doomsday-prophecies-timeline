# Improvements

Status of the enhancements planned for the dataset, the timeline page and the GitHub Pages deployment.

## 1. Data & Content (`doomsday_prophecies_timeline.csv`)
- [x] **Source & Fact-Check URLs:** `source_url` column, linked from the detail modal.
- [x] **Geographic Region / Culture:** `region` column with a filter.
- [x] **Broader Global Traditions & Far-Future Entries:** Zoroastrian *Frashokereti*, Norse *Ragnarök* and Hindu *Kali Yuga*, plus a toggle for far-future predictions (Newton's `2060`, Talmudic `2240`, Nostradamus's `3797`).
- [x] **Mechanism / Trigger Tagging:** `trigger` column with a filter.

## 2. Visuals & Interactive Features (`doomsday_prophecies_timeline.html`)
- [x] **Live CSV Fetch (with Offline Fallback):** The CSV is fetched over HTTP/HTTPS; embedded `INITIAL_DATA` is used otherwise.
- [x] **Logarithmic / True-Time Scrubber Mode:** Rank-spaced, true-time and log-scale modes on the density map.
- [x] **Century & Category Breakdown Chart:** Clickable bar charts by century, category, trigger and region.
- [x] **Shareable Deep Links:** Filters and the open entry are kept in the URL query string.
- [x] **"Fact or Hoax?" Mini-Quiz Mode:** Eight-question quiz based on `record_type`.

## 3. Repository & Hosting (`index.html`, `README.md`, CI/CD)
- [x] **Zero-Redirect Root Page + Social Previews:** `index.html` serves the timeline directly, with Open Graph tags and a preview image.
- [x] **GitHub Actions Validation:** A workflow checks CSV integrity and that the HTML files are in sync. GitHub Pages already deploys `main` on every push, so no separate deploy job is needed. Regenerating the HTML stays a local step (`--sync`).
- [x] **README Live Demo & Preview:** Live URL and screenshot added to `README.md`.
