# Doomsday Prophecies & Apocalyptic Myths Timeline

The world has been ending for 4,000 years. This is an interactive timeline and open dataset of recorded doomsday predictions, ancient apocalyptic literature, and debunked end-of-the-world myths, from **2800 BCE (claimed) through 2026 CE**, plus a few dates still to come.

**[View the live timeline](https://mekisamuel.github.io/doomsday-prophecies-timeline/)**

[![The timeline's header: a total solar eclipse above a skyline that runs from an ancient ziggurat to modern towers](./docs/preview.png)](https://mekisamuel.github.io/doomsday-prophecies-timeline/)

## Features
- An eclipse that reaches totality as the page opens and ends as you scroll. Light mode is the morning after.
- A reading view with a short introduction to each era, a running year counter, and a sky that changes color as you move through history
- A map of every prediction, arranged three ways: recent years stretched, to scale, or by era
- Horizontal and table views
- Search, plus filters for era, period, category, region, trigger and record type
- Clickable charts by period, trigger, region and category
- Permanent links to entries, which also preserve your filters
- "Fact or hoax?" quiz
- CSV import and export
- Full keyboard control, labels for screen readers, and a button to pause all animation. Animations start paused on devices set to reduce motion.
- Works offline: open the HTML file directly in a browser

## Files
- [`doomsday_prophecies_timeline.csv`](./doomsday_prophecies_timeline.csv): the dataset (67 entries, 14 columns). Each entry has a permanent `id`, a source link and a `record_type` of `Historical Prediction`, `Literary / Mythic` or `Apocryphal / Hoax`.
- [`doomsday_prophecies_timeline.html`](./doomsday_prophecies_timeline.html): the timeline page, with a copy of the dataset embedded for offline use.
- [`index.html`](./index.html): a generated copy of the timeline page, served at the site root. Don't edit it directly.
- [`scripts/validate_and_sync.mjs`](./scripts/validate_and_sync.mjs): validates the CSV and updates both HTML files.

## Updating the timeline
After editing the CSV or `doomsday_prophecies_timeline.html`, run this (Node 18+, nothing to install):

```sh
node scripts/validate_and_sync.mjs --sync
```

To add an entry, place its row in date order, renumber `order` below it, and give it a new `id` in lowercase words joined by hyphens, such as `prophet-hen-of-leeds`. Links people share use the `id`, so never change or reuse one.

Commit the regenerated HTML files along with your change. GitHub Actions runs the same script with `--check` on pushes to `main` and on pull requests, and fails if the CSV is invalid or the files are out of sync.

## Credits
Headings are set in IM FELL French Canon by Igino Marini, with numerals from Libre Caslon Display. Both are embedded under the [SIL Open Font License](https://openfontlicense.org).
