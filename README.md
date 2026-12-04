# anne-automates.github.io

The home page of https://anne-automates.github.io/ : Lab HyperAutomatisation, Anne's lab: the experiments of the two collections, with their filters and a reader.

- `index.html`: a static page, no build. `assets/catalogue.js` reads `pad-samples/samples.json` and
  `copilot-studio-samples/samples.json` (published by each collection's site) to fill the numbers, the covers of the
  readout, the filters, the experiments (cards or log) and the reader (`#/pad/<id>` opens one); the technique labels come from each
  repository's `techniques.yml`. Without them the page stays as written, with links to the galleries.
- The collections live in their own repositories:
  [pad-samples](https://github.com/anne-automates/pad-samples) and
  [copilot-studio-samples](https://github.com/anne-automates/copilot-studio-samples).

## Look

The lab follows the design of [BookToFlow](https://booktoflow.com/): white paper, navy ink `#1D2430`, a pale-blue wash
`#EEF3F8` for alternating bands, one orange mark `#E4572E` (buttons in `#C84522`), teal links `#0B7A75`, the navy band
`#1C2330` to close. IBM Plex Sans for the interface and headings, Source Serif 4 for reading, IBM Plex Mono for code,
served from `assets/fonts/` (licenses beside them). Light only.

- `assets/brand.css`: the tokens and the fonts, shared by the three sites.
- `assets/home.css`: the home page, laid out as a lab (its own layout, BookToFlow's colours and type).
- `assets/collections.css`: the theme of the two MkDocs sites; each loads `/assets/brand.css` and
  `/assets/collections.css` from this site (see their `overrides/main.html`).
- `assets/anne-mark.svg`: Anne's mark (the A of nodes, in BookToFlow's single orange `#E4572E`); `favicon-32.png`,
  `apple-touch-icon.png`, `anne-social.png` (the link preview) and `anne-avatar.png` (the picture of the GitHub
  account, on white so that it fits the round frame) are drawn from it, as is `anne-logo.png` of the profile
  repository. The former logo files (`anne-logo.png`, `anne-favicon.png` here) are no longer used by the pages.
