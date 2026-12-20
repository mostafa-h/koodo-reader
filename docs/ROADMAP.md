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
  (Eudic, Anki, MaiMemo) and KOReader progress sync are now open code in
  `utils/sync/`, checked against the closed originals in
  `utils/sync/thirdparty.test.ts`.
- Left: the Electron main process still loads `kookit-extra.min.mjs`.
  It goes away with Electron, after the Tauri move.

## Open-core stages

- Stage 4: replace the closed book engine (`kookit.min`: BookHelper,
  StyleHelper and the renderers) with foliate-js + pdf.js.
