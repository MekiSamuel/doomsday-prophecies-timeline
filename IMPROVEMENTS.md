# Improvements

Status of the enhancements planned for the dataset, the timeline page and the GitHub Pages deployment. Finished work comes first; ideas for what to do next are at the end.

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

## 4. Visual Refresh
- [x] **Eclipse Header:** An animated total eclipse above a skyline that follows the timeline's eras. Light mode shows the morning after.
- [x] **Reading Comfort:** Shorter lines, larger text, an introduction to each era, charts and era links beside the text, and a year counter that follows the scroll.
- [x] **Symbols:** One icon per `trigger`, used along the timeline and in the entry dialog.
- [x] **Prediction Map:** Dots pile up where predictions cluster and move between three arrangements.
- [x] **Chart Bars:** The bars were never visible (zero width and height). They now draw, split by record type.
- [x] **Quiz Fairness:** Clues no longer give the answer away, point to the wrong one, or stop mid-sentence.
- [x] **Accessibility:** Entries open from the keyboard, dialogs keep focus inside, text contrast is checked in both themes, and animation can be paused.

## Next Ideas
Roughly in the order they would pay off.

### Content
- [ ] **Permanent Entry Links:** Shared links use `?entry=<order>`, and `order` is renumbered whenever an entry is added mid-timeline. Add a fixed `id` column (e.g. `prophet-hen-of-leeds`) **before adding more entries**.
- [ ] **"What Happened Next" Column:** 49 of 67 entries only say "Unfulfilled". Record what followed: how believers reacted, what it cost, what grew out of it.
- [ ] **More Hoaxes:** There are only 4, so every quiz round repeats the same ones. About 10 more would give it variety.
- [ ] **Wider Coverage:** Europe and North America make up 44 of 67 entries, and Africa, South America and Oceania have none.
- [ ] **Stronger Sources:** 66 of 67 source links go to Wikipedia. Add a second link to a book, paper or museum record for the major entries.

### Experience
- [ ] **Pictures:** Public-domain art and photographs for major entries, such as Botticelli's *Mystical Nativity* or 1910 comet postcards, with credits.
- [ ] **On This Day:** 18 entries have an exact date. Greet visitors with the closest anniversary.
- [ ] **Guided Trails:** Short themed paths of five or six entries, such as comets, number puzzles, or people who set a second date after the first one failed.
- [ ] **Share Cards:** Give each entry its own title and picture when its link is shared. This needs one small generated page per entry.

### Upkeep
- [ ] **Block Bad Deploys:** GitHub Pages publishes `main` even if validation fails. Deploy from the workflow instead, after the check passes.
- [ ] **Scheduled Link Check:** Run `--check-urls` monthly to catch dead sources.
- [ ] **Browser Tests in CI:** Automate checks of filters, views, dialogs, the quiz and contrast in a real browser.
