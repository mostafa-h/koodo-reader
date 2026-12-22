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
| Electron (being phased out) | `main.js`, `preload.js` | The old desktop shell. Don't add features |
| HTTP server (optional) | `httpserver/` | Go server from Koodo Reader, used in the Docker image |

In Tauri and in a browser the app takes the same path: `isElectron` is false, and books and
settings are kept in the web view's storage.

```
src/
  assets/locales/     texts, one file per language (en.json is the source)
  assets/lib/         kookit-extra: closed files left from Koodo, used by Electron and tests only
  components/         shared interface parts and dialogs
  containers/         home, discover, journal, readingList, lists, settings, sidebar
  engine/             book engine; engine/reader has the logic behind the reader
  pages/              manager, openReader, stats, redirect
  store/              useAppStore.ts
  utils/              files, storage, sync (WebDAV), OPDS, plugins, catalogues
docs/ROADMAP.md       what was done, why, and what is next
```

## Formats

EPUB, PDF, MOBI, AZW, AZW3, FB2, FBZ, CBZ, TXT, MD, DOCX, HTML, HTM and XHTML; CAJ is converted to
PDF, KDZ is the app's own package. The list is `supportedFormats` in `src/utils/common.ts`.

## Commands

```bash
yarn install --ignore-scripts   # Yarn 1, through Corepack
yarn start                      # browser, http://127.0.0.1:3000
yarn tauri:dev                  # desktop window (needs Rust)
yarn build
yarn typecheck
yarn test
```

Known failures in `yarn test`: 8 tests in `dict-reader.test.ts`, and
`customVoiceSandboxElectron.test.ts`, which needs Electron.

## Rules

- Commit or push only when asked.
- Look for existing code before writing new code; keep changes small.
- All visible text uses `t("key")`, with the key in `src/assets/locales/en.json`.
- Function components with hooks. Select single fields from the store
  (`useAppStore((s) => s.manager.books)`); outside components use `useAppStore.getState()`.
  No Redux, `connect`, `withRouter` or `withTranslation`.
- `index.tsx` only re-exports `component.tsx`. A component imports its own CSS.
- Colours, fonts, sizes and radii come from the tokens in `public/assets/styles/theme.css`.
  Tailwind v4 classes take the `tw:` prefix (`tw:flex`, `tw:bg-surface-2`).
- Throttle `mousemove`, `scroll` and `resize` with `throttle` from `src/utils/common.ts`.
- Book pages are sandboxed frames without scripts. Attach listeners from the parent, and never let
  a book load anything from the web.
- Don't change how positions, notes and bookmarks are stored without reading
  `src/engine/reader/legacy.ts`: existing libraries must keep working.
- Don't edit the minified files in `src/assets/lib/`.
- Don't log tokens, passwords or full book paths.
- Routes use `HashRouter` (react-router v7); routes with sub-paths need `/*`.
- Electron only: a new IPC channel must also be listed at the top of `preload.js`.
- Keep the credit to Koodo Reader and the AGPL licence.
