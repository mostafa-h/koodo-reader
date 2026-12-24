# foliate-js (vendored)

Book parsers and the reader view from [foliate-js](https://github.com/johnfactotum/foliate-js),
by John Factotum, MIT licence (see `LICENSE` in this folder).

- Source commit: `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01)
- Files are copied unchanged except for the local changes below, so they
  can be refreshed from upstream (reapply those changes after copying).

## Local changes

- `pdf.js` is a local file, not foliate's wrapper (which loads pdf.js from
  `vendor/pdfjs/`): it re-exports `makePDF` from `../pdfBook.ts`, which
  uses `pdfjs-dist`. Each page is drawn in the main document and inserted
  as an `<img>`, because the page frames run without scripts.
- `paginator.js` and `fixed-layout.js`: the page frames use
  `sandbox="allow-same-origin"`, without `allow-scripts`, so a book's own
  scripts never run. Only WebKit (Safari, Tauri on macOS and iOS) keeps
  `allow-scripts`, which foliate needs there; `../openBook.ts` adds a
  Content-Security-Policy that blocks scripts in each EPUB and KF8 section
  instead (old-format MOBI has no hook for this yet).
- `paginator.js`: `setStylesImportant` returns early when the element is
  missing (a page that is still loading may have no body).
- `view.js` defines the `<foliate-view>` element as soon as it loads, so
  `../openBook.ts` repeats its `makeBook` steps instead of importing it.
- `tts.js`: a book that doesn't say its language is split into words as
  English (it stopped with an error).
- zip.js runs without web workers (`configure({ useWebWorkers: false })`).

## Updating

Copy the same files from a newer upstream commit, update the commit above,
then run `npx vitest run src/engine`.
