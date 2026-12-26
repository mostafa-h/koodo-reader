# ebuck readeer — ideas for later

Ideas waiting their turn. Suggest them when planning the next improvements.

## Sync (WebDAV)

The first version syncs reading data only. Before adding more, test the
current sync with a real provider (e.g. Koofr) on phone and PC.

1. **Covers and book details.** Upload each book's cover once as
   `covers/<md5>.jpg` and sync edited title, author and other metadata.
   Small and quick; do this first.
2. **Book files.** Store files as `books/<md5>.<ext>` in the same folder,
   uploaded once per file (same fingerprint = same file). Settings:
   - download all books automatically (PC),
   - download only when a book is opened, showing "in the cloud" in the
     library (phone),
   - only on Wi-Fi.
   Deleting a book asks whether to delete the cloud copy too.
   EPUBs are 0.5–5 MB; PDFs and comics 20–200 MB.
3. **Import books from the WebDAV folder** (replaces the removed Koodo
   cloud-drive import).
4. **Custom backgrounds and fonts** as files in the sync folder.
5. **Reader look** (font, size, theme, margins) as an optional setting,
   since some people want different sizes on phone and PC.
6. **Router FTP** (Huawei EG8145V5 USB storage) as a home-only backend.
7. Known limit: if two devices start from the same backup, the shared
   reading-time history is counted twice on the first sync.

## Cleanup left from removing Koodo services (done)

- Removed Koodo's paid "Official" translation, dictionary, AI assistant,
  voices, OCR, book-title recognition, full-book translation and word
  definitions. Stored choices of them fall back to the free defaults on
  start (`utils/storage/koodoCleanup.ts`).
- Removed the old cloud-drive sync, cloud import and cloud backup, the
  Koodo update checker, the support dialog and the request code behind them.
- "Get metadata" in Edit book now searches Open Library.
- Note export (Notion, Yuque, Readwise, IMA, SiYuan, Markdown), word export
  (Eudic, Anki, MaiMemo) are now open code in `utils/sync/`, checked
  against answers recorded from the closed originals in
  `utils/sync/thirdparty.test.ts`.
  KOReader progress sync was later dropped (see below).
- `kookit-extra`, the last closed library, is removed. The Electron app
  needed it, so the Electron files were removed too (see the end).

## Open-core stages

Stages 1–3 (open ConfigService, own WebDAV sync, AppConfig) are done.

### Stage 4: replace the closed book engine

Replace `kookit.min` (BookHelper, StyleHelper and the renderers) with
foliate-js (EPUB, MOBI/AZW/AZW3, FB2/FBZ, CBZ) and pdf.js (`pdfjs-dist`).
Work happens on the `stage4-engine` branch (step 8 on
`stage8-remove-kookit`). Each step keeps the app working; kookit stayed as
the fallback until step 8.

1. **Book parser (done).** `src/engine/`: foliate-js copied into
   `src/engine/foliate/`, `openBook.ts`, `pdf.ts` (scanned and protected
   PDF detection, cover, details) and `metadata.ts`, whose
   `createBookRecord` builds the same library record as
   `BookHelper.generateBook`. Tested in `src/engine/*.test.ts`.
2. **Importer (done).** `importLocal` reads EPUB, MOBI/AZW/AZW3, FB2,
   CBZ and PDF with the open engine (`engine/importRecord.ts`) and falls
   back to the old engine if it fails. Settings → General → "Read book
   details with the old engine" switches back. Protected PDFs ask for the
   password in the app's own dialog. pdf.js is its own build file, loaded
   only when a PDF is imported.
   Compared on 21 free sample books (EPUB 3 samples, pdf.js test PDFs, a
   Project Gutenberg MOBI, a comic, a scanned PDF, an FB2): 19 give the
   same record as the old engine; the other 2 are PDFs with an unknown
   password, where both fail. Books imported this way open in the current
   reader. Differences on purpose: the open engine reads a MOBI's own ISBN
   field, which the old one skipped. The open engine is slower on PDFs
   (about 0.5 s against 0.2 s, mostly loading pdf.js).
3. **Reader view (done).** It began as a preview next to the old reader,
   which step 8 removed. It opens EPUB, MOBI/AZW/AZW3, FB2, CBZ and PDF
   in a new reader page (`pages/openReader`, route `/read/:key`). It uses `<foliate-view>`
   (paginated, scrolled, one or two pages, fixed layout for comics) and,
   for PDF, `engine/pdfBook.ts` on `pdfjs-dist`, with pdf.js's fonts,
   cmaps and wasm files in `lib/pdfjs-dist/`. It has page turning (keys,
   taps, page edges), contents, a progress slider, page in chapter, the
   reader themes, font, font size, line height, alignment and margins.
   Settings use the old reader's stored values, per-book styles included.
   Reading time and recent books are recorded as in the old reader.
   Book scripts never run: page frames are sandboxed without scripts and
   each section gets a Content-Security-Policy.
   Not in the new reader yet: brightness, auto-scroll and the reading
   ruler (step 6). Search, read aloud and the text tools came in
   step 5.
   Layout: the title and chapter sit over the top left of the page text,
   the page in the chapter and minutes left in it over the top right, and
   the progress bar with the page in the book under the text. The bar is a
   "chapter magnifier": the book split into chapter segments, the current
   chapter drawn at least a quarter of the width and filling as you read;
   hover shows the chapter and how much of it is read, dragging or keys
   seek (PageUp/PageDown by chapter). The contents can be pinned open on
   windows 900px or wider. Page in the book is estimated from the text
   length for reflowable books (exact for PDF and comics).
   Pages turn only with the arrow keys, the mouse wheel or a trackpad
   swipe (one turn per swipe), the page buttons, and swipes on touch
   screens; clicks on the page never turn it or hide the buttons, except
   that in distraction-free mode a finger's tap on the left or right third
   turns the page without showing the buttons. Up/Down and PageUp/PageDown
   turn pages too (Up/Down move a few lines when scrolling), and
   Ctrl+Right/Left go to the next/previous chapter. Buttons
   for the previous/next page and chapter sit beside the progress bar, and
   Go to (toolbar, or the page number) opens a page or a chapter. Reading
   options choose what shows: title, page numbers, time left, page buttons,
   progress (both, book, chapter or off), and whether the buttons always
   show or only after the mouse moves or a finger drags (a tap doesn't
   count). Distraction-free mode leaves only the text; the title, numbers
   and progress come and go with the buttons.
   Reading options also have named custom themes (background, text, headings,
   links) and a font list with search, with the device's fonts apart.
   Ask AI shows in the selection menu only once an AI model for it is set up.
   WebKit gap: old-format MOBI (MOBI6) sections get no
   Content-Security-Policy, and on WebKit the frames must allow scripts;
   add an app-wide CSP in the Tauri build to close this.
4. **Saved positions and notes (done).** Nothing is converted or rewritten
   in bulk: both readers read and write the same records, so either can be
   used at any time, on any device.
   The old reader's chapters are the sections of the same foliate-js book
   objects (kookit uses foliate's EPUB, MOBI, FB2, comic and PDF parsers),
   so its `chapterDocIndex` is a section index in the new reader too.
   `engine/reader/legacy.ts` reads and writes its formats:
   - Position: the first 200 characters of a block (`text`) and the block's
     place in the chapter (`count`), or a page number inside very long
     blocks. The new reader writes `text` and `count` as well, and keeps its
     own CFI under `open` with a signature of those fields; when another
     reader or device changes them, it converts them instead.
   - Highlights and notes: the same `notes` records. Text highlights store
     a rangy character range in the chapter (the same rangy 1.3.0 the old
     reader uses), PDF highlights store rectangles in PDF page coordinates.
     The new reader finds old highlights by their range, or by their text
     near it when the documents differ, and also keeps its own CFI in the
     note's `cfi` JSON. Notes opened from the notes list open at the
     highlight in either reader.
   The new reader makes highlights in the old reader's four styles and
   colours, edits and deletes notes, and lists the book's highlights next
   to its contents.
   Tested on real books between the two readers: EPUB, MOBI and FB2
   positions both ways; EPUB, MOBI and PDF highlights made in each reader
   and shown in the other over the same words.
   Limits: a page number from the old reader is approximate here, because
   the two readers lay out pages differently; the new reader always writes
   exact positions. Comics and fixed-layout EPUBs have no highlights. With
   "start from an even page" in two-page mode, the old reader numbers PDF
   and comic pages one higher; those positions are off by one page.
5. **Search, read aloud and text tools (done).**
   - Search: a search panel on foliate-js's `search.js` lists matches by
     chapter with the words around them, marks them on the page and goes to
     one when chosen. PDFs are searched through each page's text
     (`pageTextDocument` in `engine/pdfBook.ts`). At most 1,000 results are
     listed.
   - Read aloud (`pages/openReader/readAloud.ts`): reads sentence by
     sentence with foliate-js's `tts.js` (from the page shown, or from a
     selection), highlights the sentence, turns pages and goes on into the
     next chapter or PDF page. Play, pause, previous and next sentence,
     voice and speed. It uses the device's voices
     (`speechSynthesis`). The voice, speed and text rules are the old reader's settings, so both
     readers share them. Pages without text (scans, comics) say so instead
     of turning in silence.
   - Ask AI in the selection menu, free over the page or pinned to the right
     (`pages/openReader/askAI/`).
   Tested in the browser with a stand-in speech engine on EPUB, MOBI, FB2
   and PDF (`engine/reader/speech.test.ts` for the parts without a page).
   Not done: OCR of scanned pages, which the old engine draws into its own
   pages. The app has no OCR engine any more. Search in comics finds
   nothing, as they have no text.
6. **Features only the closed engine had.**
   Done: text settings and bookmarks.
   - Letter and paragraph spacing (the old reader's keys and ranges), the
     bundled Lora in book pages, fonts added in Settings → Font management
     (loaded into each page from the stored file) and the computer's fonts
     when the browser already allows listing them.
   - Bookmarks are the old reader's `bookmarks` records, whose `cfi` holds
     the position record as JSON (`pages/openReader/bookmarks.ts`), so both
     readers open each other's. The toolbar button marks or unmarks the
     page, a ribbon shows on marked pages, and the contents panel has a
     Bookmarks tab.
   Still to rebuild or drop:
   reading ruler, bionic reading, PDF crop, comic layouts (two pages,
   right to left), drawing on pages, pre-caching, OCR of scanned pages. Rebuild the ones people
   use; list the rest here.
7. **Other formats.** TXT and Markdown (marked), DOCX (mammoth) and HTML
   converted to a simple book; CBR/CB7 with libarchive.js. UMD, CHM, DJVU,
   OFD, XPS and CAJ: drop, or plan separately if anyone needs them.
   Done: TXT, Markdown, HTML/XHTML and DOCX (`engine/documentBook.ts`).
   They import with the open engine and open in the new reader when it is
   on. Text files are decoded by BOM, UTF-8, the stored charset or a
   chardet guess (GBK and others). Chapters come from headings ("Chapter
   3", "第三章", Markdown/HTML/Word headings); long chapters are cut into
   parts. Pages are cleaned: scripts, frames, forms, styles and remote
   images are removed, so a book never loads anything from the web.
   Positions saved by the old reader are found by their text, in any
   chapter. Not done, by choice: CBR/CB7.
8. **Remove `kookit.min` (done)** and its `serverRegion` setting.
   The new reader is the only reader: every book opens at `/read/<key>`,
   and addresses saved by the old reader (`/epub/<key>`, `/pdf/<key>`, …) are sent there. Import uses only the open engine;
   a file it can't read fails with a message instead of falling back.
   Removed: the old reader page and everything only it used (its toolbars,
   panels, popups and dialogs), `kookit.min.js`, `kookit.min.css`, the old
   pdf.js copy, 7-Zip and unrar wasm, fabric.js, highlight.js and the
   book layout styles (heti, han, typo, Tufte, Typebase). Settings →
   General loses "Open books in the new reader", "Read book details with
   the old engine" and "Auto precache books after import"; the Pre-cache
   menu items are gone ("Delete pre-cache" stays, to free the space).
   The vendor build file went from 5.1 MB to 3.3 MB.
   Formats only the old engine read can no longer be imported or opened:
   CBR, CBT, CB7, UMD, CHM, DJVU, OFD, XPS/OXPS, PPT/PPTX, DOC, RTF,
   MHTML and XML. Books already in the library in these formats stay
   listed (notes, details and the file are kept) and say so when opened.
   CAJ (converted to PDF) and Koodo's kdz packages could still be imported
   until phase 2 of "Replacing Koodo's code" dropped them.
   Old-reader features that went with it and are not rebuilt: reading
   ruler, bionic reading, book layout styles, code highlighting, vertical
   text, Chinese conversion, full-book translation, PDF crop and page
   scaling, comic two-page and right-to-left layouts, drawing on pages,
   pre-caching, OCR of scanned pages, Discord status. Brightness and
   auto-scroll were not rebuilt either (step 6).
   `kookit-extra` followed later. The tests that compared the open code
   with it now compare with answers recorded from it.

Known risks: PDF speed on phones,
and right-to-left and vertical text in the new renderer.

## Installed app window (done)

- The window has no native frame on Windows and Linux. The page draws the
  title bar (`components/titleBar`), which takes buttons through `actions`.
  Every page leaves `--titlebar-h` free at its top. macOS and Android keep
  their own; browsers show none.
- Web links open in the user's browser after a message, which can be turned
  off there or in Settings → General (`utils/desktop/externalLinks.ts`).
- The webview's "http://tauri.localhost wants to…" prompts are answered by
  the app (`src-tauri/src/window.rs`), which asks in its own name first.
- The Windows installer is the `.exe` only, with our artwork and texts
  (`src-tauri/tauri.windows.conf.json`, `src-tauri/windows/`). It offers to
  remove the `.msi` of earlier builds. After a Tauri upgrade, compare
  `windows/English.nsh` with Tauri's file: every name has to be there.
- Frosted glass (Settings → Appearance, off by default) lets the blurred
  desktop show through the sidebar and library. Windows only
  (`src-tauri/src/glass.rs`, `assets/styles/glass.css`); the switch is hidden
  elsewhere. Changing it restarts the app: the window must be created
  see-through.
- Later: a glass look for Android, browsers and Linux, drawn over a soft
  picture of our own, since the desktop can't show through there.
- Later: sign the installer, so SmartScreen shows a publisher (SignPath
  Foundation is free for open-source projects that it accepts).
- Later: Windows 11's snap layouts menu when hovering over Maximize. The
  webview covers that button, so it needs native code. Snapping by dragging
  to an edge and Win+arrow keys don't depend on it.

## Dropped features and alternatives

These depended on Koodo's servers, website, browser extension or links, or
on KOReader. They were removed on `stage4-engine`; stored settings for them
are cleared on start (`utils/storage/koodoCleanup.ts`). Internal storage
names (`koodo_directory_handle`, `KoodoFileSystemDB`) are kept
so existing libraries still load.

| Dropped | Alternative |
| --- | --- |
| KOReader progress sync | Reading positions already sync through our WebDAV sync. If KOReader users ask, add a converter between CFI and KOReader's xpath positions after stage 4 step 4. |
| Featured backgrounds (Koodo storage) | Bundle a few free backgrounds, and/or let people add one from a link. Custom backgrounds still work. |
| Featured fonts (Koodo storage) | Pick from Google Fonts (open licence, `fonts.gstatic.com`) or bundle a small set. Custom fonts still work. |
| Cloud dictionaries (Koodo storage) | None: looking up words was removed (see "Replacing Koodo's code"). |
| Paddle OCR (models from Koodo storage) | None: OCR was removed (see "Replacing Koodo's code"). |
| Koodo browser extension (CORS for note and word export in the web build) | Tauri HTTP plugin in the app. The web build supports only services that allow CORS. |
| `koodo-reader://` links (Copy book link, Copy note link) | `ebuck-readeer://` links with the Tauri deep-link plugin. |
| Koodo website links (help, tutorials, app download) and the footer | Our own docs in this repository; downloads point to GitHub releases. |

The Electron files are removed: `main.js`, the preload scripts, the native
modules, the packaging settings and icons, and every Electron-only branch in
`src/`. Gone with them are settings that only worked there (proxy, snapshots,
storage location, local dictionaries, folder import, Markdown folder export).

## Replacing Koodo's code

The rest of Koodo's own code goes in six phases. The licence stays AGPL-3.0
until all of them are done.

1. **Remove (done).** Gone: the built-in online services (translation,
   dictionary, voices, OCR), custom plugins, the app lock, the sign-in page
   and the language name lists. What stays:
   - Ask AI, with the model picked in Settings (`utils/ai/assistants.ts`).
   - Words looked up before. They can still be exported, and backups still
     hold them.
   - The "plugins" table of old libraries. Backups still read and write it,
     but the app only takes AI models from it.
   - The app lock's password or PIN is cleared on start
     (`utils/storage/removedFeatures.ts`).
2. **Files and data (done).** Written again from
   `docs/rewrite/phase-2-files-and-data.md`, without looking at the old
   files, and compared with results saved from the old code (`compat/`).
   Existing libraries and backups still open; no data is converted. CAJ
   import and Koodo's kdz packages were dropped. What is where now:
   - Tables: `utils/storage/databaseService.ts`; as SQLite files:
     `tableFile.ts` next to it. Changes to a table are made one after
     another, also between tabs, and fail without touching anything when the
     table can't be read.
   - Library folder: `utils/file/localFile.ts`. Sync doesn't run while the
     folder can't be opened: the library would look deleted.
   - Backup, restore, exports, notes and book import: `utils/file/`.
   - Covers of Wishlist and Read entries: the entry has the picture's address,
     `utils/catalog/keptCovers.ts` downloads a copy (`catalog/` in a library
     folder and in backups). Pictures from sites that don't allow downloads
     are still shown from their address.
   - The helpers of the old `utils/common.ts` are split by subject; the list
     is in `compat/where.mjs`.
3. **Library (done).** Written again from
   `docs/rewrite/phase-3-library.md`, without looking at the old files, and
   compared with results saved from the old pages (`compat/ui/`). Books, page
   headings, sidebar and header look as before; collections, the selection
   bar, notes and tags got the app's own look. What is where now:
   - Frame, dialogs, dropped files: `pages/manager/`. The page, mode and shelf
     follow the address (`usePage.ts`).
   - Books and collections in the three views: `components/libraryTile/` and
     `components/collectionItem/`.
   - Lists: `containers/lists/`. `tileList/` draws only the rows in sight;
     `bookList/listing.ts` says what is listed.
   - The language of a first start: `utils/language.ts`.
4. **Settings and dialogs (done).** Written again from
   `docs/rewrite/phase-4-settings-and-dialogs.md`, without looking at the old
   files, and compared with results saved from the old ones (`compat/ui/`).
   Twelve settings that did nothing are gone. What is where now:
   - The settings window: `components/dialogs/settingDialog/`; its list of
     pages is `sections.ts`. The pages: `containers/settings/`, with what they
     share in `parts/`. Settings that are only a switch are listed in
     `switches.ts`.
   - Shortcuts: the actions and their first keys in `constants/shortcuts.ts`,
     reading and storing them in `utils/reader/shortcuts.ts`. What a key does
     in the reader: `pages/openReader/shortcutKeys.ts`.
   - Menus with submenus: `components/ui/menu/`; where they open:
     `utils/ui/menuPosition.ts`. The "…" menu: `components/dialogs/actionDialog/`.
     The sort menu, which only borrows the look: `components/dialogs/sortBookDialog/`.
   - Taking books off a shelf, into the trash or away for good:
     `utils/storage/removeBooks.ts`. The dialogs: `components/dialogs/`.
   - Every export and its messages: `utils/file/exportFrom.ts`.
   - Full screen: `utils/desktop/fullscreen.ts`. Selected text in the reader:
     `pages/openReader/selection.ts`.
5. **Popups and stats (done).** Written again from
   `docs/rewrite/phase-5-popups-and-stats.md`, without looking at the old
   files. Reading Stats looks as before and was compared with results saved
   from the old page (`compat/ui/`); Ask AI and the note editor got the app's
   own look. What is where now:
   - Reading Stats: `pages/stats/`. `useStats.ts` counts; what the buttons
     open is placed by `popover.tsx`.
   - The library's note editor: `components/dialogs/noteDialog/`. The picker
     for kinds and colours of marks, which the reader uses too:
     `components/markPicker/`.
   - Ask AI: `pages/openReader/askAI/`. What was said, and answers on their
     way: `talks.ts`. Where its window is: `placement.ts` and `useWindow.ts`.
     Whether it is open, and about which text: `state.ts`.
   - A new note goes to other services from `pages/openReader/annotations.ts`.
   - The store lost everything that nobody read any more.
6. **Core, translations, images and the final check (done).** Written again
   from `docs/rewrite/phase-6-core.md` and `phase-6-translations.md`, without
   looking at the old files. The app comes in 16 languages; the other 25, the
   old pictures and the Docker server are gone. What is where now:
   - The store: `store/useAppStore.ts`; the order of the library:
     `store/librarySort.ts`.
   - Requests to AI services: `utils/request/`.
   - The start of the app: `index.tsx`, `i18n.ts`, `utils/ui/theme.ts`,
     `accent.ts` (the theme colour) and `utils/reader/launchUtil.ts`.
   - Own translations, with import and export: `utils/ownLanguages/` and
     `containers/settings/generalSetting/ownLanguages/`.
   - Styles for the whole app: `assets/styles/tokens.css` and `base.css`.

   What is still Koodo's: names that saved data needs (setting names, tables,
   `koodo_directory_handle`), so that old libraries open; single lines such as
   imports, and many short English labels ("Notes", "Add to favorite"). No
   native speaker has read the translations yet. All libraries have licences
   that allow use in an MIT or AGPL app. The licence is still AGPL-3.0;
   changing it is the owner's decision, and versions published before stay
   AGPL-3.0.
