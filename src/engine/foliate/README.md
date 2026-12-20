# foliate-js (vendored)

Book parsers and the reader view from [foliate-js](https://github.com/johnfactotum/foliate-js),
by John Factotum, MIT licence (see `LICENSE` in this folder).

- Source commit: `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01)
- Files are copied unchanged, so they can be refreshed from upstream.

## Local changes

- `pdf.js` (foliate's pdf.js wrapper) is not included: it loads pdf.js from
  `vendor/pdfjs/`. PDF goes through `pdfjs-dist` in `../pdf.ts` for now; the
  wrapper will be adapted when the reader view is switched over.
- `view.js` defines the `<foliate-view>` element as soon as it loads, so
  `../openBook.ts` repeats its `makeBook` steps instead of importing it.
- zip.js runs without web workers (`configure({ useWebWorkers: false })`).

## Updating

Copy the same files from a newer upstream commit, update the commit above,
then run `npx vitest run src/engine`.
