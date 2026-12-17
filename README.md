# Doomsday Prophecies & Apocalyptic Myths Timeline

The world has been ending for 4,000 years. This is an interactive timeline and open dataset of recorded doomsday predictions, ancient apocalyptic literature, and debunked end-of-the-world myths, from **2800 BCE (claimed) to today**, plus a few dates still to come.

**[View the live timeline](https://mekisamuel.github.io/doomsday-prophecies-timeline/)**

[![The timeline's header: a total solar eclipse above a skyline that runs from an ancient ziggurat to modern towers](./docs/preview.png)](https://mekisamuel.github.io/doomsday-prophecies-timeline/)

## Features
- An eclipse that reaches totality as the page opens and ends as you scroll. Light mode is the morning after.
- A reading view with a short introduction to each era, a running year counter, and a sky that changes color as you move through history
- A map of every prediction, arranged three ways: recent years stretched, to scale, or by era
- What happened after each prediction failed, with a second source for most entries
- Guided trails of five to seven entries, and the closest doomsday anniversary to today
- Copyright-free pictures for 64 entries
- Horizontal and table views
- Search, plus filters for era, period, category, region, trigger and record type
- Clickable charts by period, trigger, region and category
- A permanent, readable page for every entry, with its own preview card when shared
- "Fact or hoax?" quiz
- CSV import and export
- Full keyboard control, labels for screen readers, and a button to pause all animation. Animations start paused on devices set to reduce motion.
- Works offline: open the HTML file directly in a browser

## Files
- [`doomsday_prophecies_timeline.csv`](./doomsday_prophecies_timeline.csv): the dataset (100 entries, 18 columns). Each entry has a permanent `id`, what happened next, a source link and a `record_type` of `Historical Prediction`, `Literary / Mythic` or `Apocryphal / Hoax`.
- [`doomsday_prophecies_timeline.html`](./doomsday_prophecies_timeline.html): the timeline page, with a copy of the dataset embedded for offline use.
- [`index.html`](./index.html): a generated copy of the timeline page, served at the site root. Don't edit it directly.
- [`images/`](./images): pictures named after their entry's `id`, with descriptions and credits in `images.json`.
- [`scripts/validate_and_sync.mjs`](./scripts/validate_and_sync.mjs): validates the CSV and updates both HTML files.
- [`scripts/build_site.mjs`](./scripts/build_site.mjs): builds the published site, including a page and share card for every entry, and a sitemap.
- [`tests/browser.mjs`](./tests/browser.mjs): checks the page in Chrome.

## Updating the timeline
After editing the CSV or `doomsday_prophecies_timeline.html`, run this (Node 18+, nothing to install):

```sh
node scripts/validate_and_sync.mjs --sync
```

To add an entry, place its row in date order, renumber `order` below it, and give it a new `id` in lowercase words joined by hyphens, such as `prophet-hen-of-leeds`. Links people share use the `id`, so never change or reuse one.

Commit the regenerated HTML files along with your change. GitHub Actions validates the data and tests the page in Chrome on every pull request. After a merge to `main` it runs the same checks and publishes the site only if they pass. Once a month it also checks every source link.

To run the browser tests yourself (Node 22+ and Chrome):

```sh
node tests/browser.mjs
```

## Credits
Pictures come from Wikimedia Commons and are in the public domain or released under CC0. Each one is credited where it appears and in [`images/images.json`](./images/images.json).

Headings are set in IM FELL French Canon by Igino Marini, with numerals from Libre Caslon Display. Both are embedded under the [SIL Open Font License](https://openfontlicense.org).
