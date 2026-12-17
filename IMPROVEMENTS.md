# Improvements

Status of the enhancements planned for the dataset, the timeline page and the GitHub Pages deployment. Finished work comes first; ideas for what to do next are at the end.

## 1. Data & Content (`doomsday_prophecies_timeline.csv`)
- [x] **Source & Fact-Check URLs:** `source_url` column, linked from the detail modal.
- [x] **Geographic Region / Culture:** `region` column with a filter.
- [x] **Broader Global Traditions & Far-Future Entries:** Zoroastrian *Frashokereti*, Norse *Ragnarök* and Hindu *Kali Yuga*, plus a toggle for far-future predictions (Newton's `2060`, Talmudic `2240`, Nostradamus's `3797`).
- [x] **Mechanism / Trigger Tagging:** `trigger` column with a filter.
- [x] **Permanent Entry Links:** A fixed `id` column (e.g. `prophet-hen-of-leeds`) used in shared links, so adding entries no longer breaks them. Older numbered links still open the right entry.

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

## 4. Visual Refresh
- [x] **Eclipse Header:** An animated total eclipse above a skyline that follows the timeline's eras. Light mode shows the morning after.
- [x] **Reading Comfort:** Shorter lines, larger text, an introduction to each era, charts and era links beside the text, and a year counter that follows the scroll.
- [x] **Symbols:** One icon per `trigger`, used along the timeline and in the entry dialog.
- [x] **Prediction Map:** Dots pile up where predictions cluster and move between three arrangements.
- [x] **Chart Bars:** The bars were never visible (zero width and height). They now draw, split by record type.
- [x] **Quiz Fairness:** Clues no longer give the answer away, point to the wrong one, or stop mid-sentence.
- [x] **Accessibility:** Entries open from the keyboard, dialogs keep focus inside, text contrast is checked in both themes, and animation can be paused.

## 5. More to Read
- [x] **What Happened Next:** Every entry now says what followed: how believers reacted, what it cost, what grew out of it.
- [x] **100 Entries:** 13 more, mostly from Asia and Africa: the Yellow Turbans, the Ghost Dance, Birsa Munda, the Dami Mission, Aum Shinrikyo and the 2025 manga prophecy among them.
- [x] **Fact Check:** The claims in the 20 entries before those were compared with their full sources, and unsupported details were corrected.
- [x] **More Hoaxes:** 14 instead of 4, so quiz rounds vary.
- [x] **Wider Coverage:** Africa, South America and Oceania (13 in total), and East and Southeast Asia (10).
- [x] **Stronger Sources:** A second source for 61 entries, and several new entries whose main source is not Wikipedia.
- [x] **Pictures:** Public-domain or CC0 pictures for 64 entries, credited.
- [x] **On This Day:** The closest anniversary, for the 23 entries with a suitable exact date. Dates of mass deaths are left out.
- [x] **Guided Trails:** Nine short paths through related entries.
- [x] **Share Cards:** Every entry has its own readable page, title and picture for shared links.

## 6. Upkeep
- [x] **Block Bad Deploys:** The site is published by a workflow, only after validation and browser tests pass.
- [x] **Scheduled Link Check:** Every source and picture link is checked monthly.
- [x] **Browser Tests in CI:** Filters, views, links, dialogs, trails, quiz and contrast are tested in Chrome on every pull request.

- [x] **No Fixed Year:** The line between past and far future follows the visitor's own year.
- [x] **Search Engines:** A sitemap, and entry pages that can be listed instead of redirecting.
- [x] **Printing:** Prints dark text on white in both themes.

## Next Ideas
- [ ] **More Second Sources:** 39 entries still have one source.
- [ ] **More Pictures:** 36 entries have none, often because no copyright-free picture exists.
- [ ] **Fact-Check the Older Entries:** The first 67 entries have not had the same full check against their sources.
- [ ] **Keep Widening Coverage:** South Asia, the Islamic world and Latin America are still thin.
- [ ] **Real Phones and Screen Readers:** WebKit, the engine behind Safari, passes a short check, but no real iPhone or screen reader has been tried.
