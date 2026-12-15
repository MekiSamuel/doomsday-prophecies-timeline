# Planned Improvements

A roadmap of potential enhancements for `doomsday_prophecies_timeline.csv`, `doomsday_prophecies_timeline.html`, and the GitHub Pages deployment.

## 1. Data & Content (`doomsday_prophecies_timeline.csv`)
- **Source & Fact-Check URLs:** Add a `source_url` column so every entry in the detail modal links directly to primary references and fact-checks.
- **Geographic Region / Culture:** Add a `region` column (e.g., Mesopotamia, Europe, North America, East Asia) for regional filtering.
- **Broader Global Traditions & Far-Future Entries:** Include additional world eschatologies (e.g., Zoroastrian *Frashokereti*, Norse *Ragnarök*, Hindu *Kali Yuga*) plus an optional toggle for far-future predictions (e.g., Newton's `2060`, Talmudic `2240`).
- **Mechanism / Trigger Tagging:** Add a `trigger` field (e.g., Comet/Eclipse, Planetary Alignment, Calendar Rollover, Numerology, Tech/Physics).

## 2. Visuals & Interactive Features (`doomsday_prophecies_timeline.html`)
- **Live CSV Fetch on GitHub Pages (with Offline Fallback):** Fetch `./doomsday_prophecies_timeline.csv` automatically when served over HTTP/HTTPS while keeping embedded `INITIAL_DATA` as an offline `file://` fallback.
- **Logarithmic / True-Time Scrubber Mode:** Add a toggle between rank-spaced and true-time/log-scale spacing on the density map.
- **Century & Category Breakdown Chart:** Add interactive bar charts showing predictions per century and category, clickable to filter.
- **Shareable Deep Links:** Sync active filters and the currently open entry modal to URL query/hash parameters.
- **"Fact or Hoax?" Mini-Quiz Mode:** Use `record_type` (`Historical Prediction` vs. `Apocryphal / Hoax`) for an interactive quiz mode.

## 3. Repository & Hosting (`index.html`, `README.md`, CI/CD)
- **Zero-Redirect Root Page + Social Previews:** Serve the timeline directly at `index.html` and add Open Graph meta tags.
- **GitHub Actions Validation & Build:** Add a workflow to validate CSV integrity (`order`, `sort_year`, column counts) and auto-build/deploy on push.
- **README Live Demo & Preview:** Add the live GitHub Pages URL and a preview screenshot to `README.md`.
