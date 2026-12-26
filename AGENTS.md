# Working on ebuck readeer

ebuck readeer is a fork of [Koodo Reader](https://github.com/koodo-reader/koodo-reader): an ebook
library, reader and reading journal. It uses Tauri 2, Vite, React 19 and Zustand.

## Parts

| Part | Where | What it does |
| --- | --- | --- |
| App | `src/` | Interface, state and storage |
| Book engine | `src/engine/` | Reads and shows books, with foliate-js (`src/engine/foliate/`) and pdf.js |
| Reader | `src/pages/openReader/` | The reading page, at `/read/:key` |
| Tauri shell | `src-tauri/` | Window, permissions, glass look, Windows installer |

In Tauri and in a browser the app takes the same path: books and settings are kept in the web
view's storage. `isTauri()` (`src/utils/opds/httpFetch.ts`) tells the two apart.

```
src/
  assets/locales/     texts, one file per language (en.json is the source)
  components/         shared interface parts and dialogs; libraryTile: books in the lists
  containers/         home, discover, journal, readingList, lists, settings, sidebar
  engine/             book engine; engine/reader has the logic behind the reader
  pages/              manager (the library's frame), openReader, stats
  store/              useAppStore.ts; librarySort.ts: the order of the books
  i18n.ts             the app's language: its own files, or one of the user's translations
  utils/              files, storage, sync (WebDAV), OPDS, plugins, catalogues
docs/ROADMAP.md       what was done, why, and what is next
compat/               checks files and data against saved results (compat/README.md)
```

## Formats

EPUB, PDF, MOBI, AZW, AZW3, FB2, FBZ, CBZ, TXT, MD, DOCX, HTML, HTM and XHTML. The list is `supportedFormats` in `src/utils/file/formats.ts`.

## Commands

```bash
yarn install                    # Yarn 1, through Corepack
yarn start                      # browser, http://127.0.0.1:3000
yarn tauri:dev                  # desktop window (needs Rust)
yarn build
yarn typecheck
yarn test
```

## Rules

- Commit or push only when asked.
- `node compat/run.mjs` and `node compat/ui/run.mjs` compare the app with saved results
  (`compat/README.md`). Never save those again to make a step pass.
- Deleting books goes through `src/utils/storage/removeBooks.ts`: the record first, then every trace.
- Keys in the reader come from Settings → Shortcuts: `src/pages/openReader/shortcutKeys.ts`.
- Page, mode and shelf of the library follow the address (`src/pages/manager/usePage.ts`).
- Look for existing code before writing new code; keep changes small.
- All visible text uses `t("key")`, with the key in `src/assets/locales/en.json` and a translation
  in every other file there (`locales.test.ts` checks them).
- The user's own translations (`src/utils/ownLanguages/`, the setting `customLanguages`) can come from
  anyone: they are only text. Never put one into the page as HTML. `i18n.language` can be `fi-x-abc123`
  or `zhCN`; for dates use `getShownDateLocale` (`utils/dateLocale.ts`).
- Function components with hooks. Select single fields from the store
  (`useAppStore((s) => s.manager.books)`); outside components use `useAppStore.getState()`.
  No Redux, `connect`, `withRouter` or `withTranslation`.
- `index.tsx` only re-exports `component.tsx`. A component imports its own CSS.
- Colours, fonts, sizes and radii come from the tokens in `src/assets/styles/tokens.css`; what holds
  for the whole app is in `base.css` beside it, everything else in the component's own CSS.
  The theme colour replaces the `--accent` tokens (`src/utils/ui/accent.ts`).
  Tailwind v4 classes take the `tw:` prefix (`tw:flex`, `tw:bg-surface-2`).
- Throttle `mousemove`, `scroll` and `resize` with `throttle` from `src/utils/throttle.ts`.
- Book pages are sandboxed frames without scripts. Attach listeners from the parent, and never let
  a book load anything from the web.
- Library tables change only through `DatabaseService`. A table that can't be read is never written over.
- After changing files, storage, backup or import code, run `node compat/run.mjs` (compat/README.md).
  Never run it with `--write`.
- Don't change how positions, notes and bookmarks are stored without reading
  `src/engine/reader/legacy.ts`: existing libraries must keep working.
- The snapshots of `core.test.ts` and `thirdparty.test.ts` were recorded from Koodo's closed library.
  Don't update them to make a test pass.
- Don't log tokens, passwords or full book paths.
- Routes use `HashRouter` (react-router v7); routes with sub-paths need `/*`.
- Keep the credit to Koodo Reader and the AGPL licence.
