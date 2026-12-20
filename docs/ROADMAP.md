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
  against the closed originals in `utils/sync/thirdparty.test.ts`.
  KOReader progress sync was later dropped (see below).
- Left: the Electron main process still loads `kookit-extra.min.mjs`.
  It goes away with Electron, after the Tauri move.

## Open-core stages

Stages 1–3 (open ConfigService, own WebDAV sync, AppConfig) are done.

### Stage 4: replace the closed book engine

Replace `kookit.min` (BookHelper, StyleHelper and the renderers) with
foliate-js (EPUB, MOBI/AZW/AZW3, FB2/FBZ, CBZ) and pdf.js (`pdfjs-dist`).
Work happens on the `stage4-engine` branch. Each step keeps the app
working; kookit stays as the fallback until the last step.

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
   Not covered yet: CBZ in the Electron build keeps its own import path;
   CBR/CBT/CB7, TXT, DOCX and the other formats still use the old engine.
3. **Reader view (done, preview).** Settings → General → "Open books in
   the new reader (preview)" opens EPUB, MOBI/AZW/AZW3, FB2, CBZ and PDF
   in a new reader page (`pages/openReader`, route `/read/:key`). It is off
   by default; the old reader is unchanged. It uses `<foliate-view>`
   (paginated, scrolled, one or two pages, fixed layout for comics) and,
   for PDF, `engine/pdfBook.ts` on `pdfjs-dist`, with pdf.js's fonts,
   cmaps and wasm files in `lib/pdfjs-dist/`. It has page turning (keys,
   taps, page edges), contents, a progress slider, page in chapter, the
   reader themes, font, font size, line height, alignment and margins.
   Settings use the old reader's stored values, per-book styles included.
   Reading time and recent books are recorded as in the old reader.
   Book scripts never run: page frames are sandboxed without scripts and
   each section gets a Content-Security-Policy.
   Not in the new reader yet: search and read aloud (step 5), bookmarks,
   fonts the user added to the old reader, paragraph and letter spacing,
   brightness, auto-scroll, reading ruler, dictionary and translation
   popups (steps 5 and 6).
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
5. **Search, read aloud and text hooks** (translation, dictionary, AI,
   OCR selection) on foliate's `search.js`, `tts.js` and the view's
   selection events.
6. **Features only the closed engine had.** Rebuild or drop each:
   reading ruler, bionic reading, PDF crop, comic layouts (two pages,
   right to left), drawing on pages, pre-caching. Rebuild the ones people
   use; list the rest here.
7. **Other formats.** TXT and Markdown (marked), DOCX (mammoth) and HTML
   converted to a simple book; CBR/CB7 with libarchive.js. UMD, CHM, DJVU,
   OFD, XPS and CAJ: drop, or plan separately if anyone needs them.
8. **Remove `kookit.min`** and its `serverRegion` setting.

Known risks: PDF speed on phones,
and right-to-left and vertical text in the new renderer.

## Dropped features and alternatives

These depended on Koodo's servers, website, browser extension or links, or
on KOReader. They were removed on `stage4-engine`; stored settings for them
are cleared on start (`utils/storage/koodoCleanup.ts`). Internal storage
names (`koodo_directory_handle`, `KoodoFileSystemDB`, `KDZ_MIME`) are kept
so existing libraries still load.

| Dropped | Alternative |
| --- | --- |
| KOReader progress sync | Reading positions already sync through our WebDAV sync. If KOReader users ask, add a converter between CFI and KOReader's xpath positions after stage 4 step 4. |
| Featured backgrounds (Koodo storage) | Bundle a few free backgrounds, and/or let people add one from a link. Custom backgrounds still work. |
| Featured fonts (Koodo storage) | Pick from Google Fonts (open licence, `fonts.gstatic.com`) or bundle a small set. Custom fonts still work. |
| Cloud dictionaries (Koodo storage) | Dictionary import still works. Add a list of free dictionaries downloaded from their own sources (FreeDict, Wiktionary dumps, GitHub releases). |
| Paddle OCR (models from Koodo storage) | Tesseract and system OCR remain. Host the PaddleOCR ONNX models in our own GitHub release, or bundle them in the Tauri app. |
| Koodo browser extension (CORS for note and word export in the web build) | Tauri HTTP plugin in the app. The web build supports only services that allow CORS. |
| `koodo-reader://` links (Copy book link, Copy note link) | `ebuck-readeer://` links with the Tauri deep-link plugin. |
| Koodo website links (help, tutorials, app download) and the footer | Our own docs in this repository; downloads point to GitHub releases. |

Still left: the Electron main process uses `kookit-extra.min.mjs` and the
`koodo-reader://` protocol. Both go away with Electron, after the Tauri move.
