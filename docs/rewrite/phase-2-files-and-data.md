# Phase 2: files and data

What the files-and-data part of the app does, written down so that it can be
written again without looking at the old code. It says what has to happen,
which names the rest of the app uses, and how data is stored. How to write it
is up to whoever writes it.

`compat/` holds the matching tests: they compare the new code with results
saved from the old code. Where this text and those results differ, the
results win, except for the points under "Do differently from the old code".

## Rules for writing the new code

1. **Never open the old versions of these files**: not in the working tree,
   not in git history (`git show`, `git diff`, `git blame`, `git log -p`),
   not on GitHub (this fork or Koodo Reader's own repository), and not
   through tools that print them, such as `grep` over the whole of `src`.
   Exclude them when searching.

   ```
   src/utils/storage/databaseService.ts   src/utils/storage/tokenService.ts
   src/utils/file/backgroundUtil.ts       src/utils/file/backup.ts
   src/utils/file/bookUtil.ts             src/utils/file/common.ts
   src/utils/file/configUtil.ts           src/utils/file/coverUtil.ts
   src/utils/file/export.ts               src/utils/file/fontUtil.ts
   src/utils/file/import.ts               src/utils/file/localFile.ts
   src/utils/file/restore.ts              src/utils/file/sqlUtil.ts
   src/utils/common.ts                    src/models/*.ts
   src/components/importLocal/*
   ```

2. Delete an old file with `git rm` before writing its replacement, so it is
   never read to be overwritten. `tsc` then names whatever is still missing.
3. These neighbours are this project's own work and may be read: `src/utils/core`,
   `src/utils/sync`, `src/utils/mobile`, `src/utils/desktop`, `src/utils/opds`,
   `src/utils/catalog`, `src/utils/ai`, `src/utils/file/saveFile.ts`,
   `src/utils/storage/koodoCleanup.ts`, `src/utils/storage/removedFeatures.ts`,
   `src/engine`, `src/pages/openReader`, `src/components/ui`, `compat`.
   Other files that call this code may be read at the places that call it.
4. If something can't be worked out from here, from the callers or from the
   tests, write the question down and ask. Don't look at the old file.
5. Names, file locations and signatures in this text are what the rest of the
   app uses. Keep them, or change every caller. `compat/where.mjs` has the
   locations the tests use.
6. No data is converted. Everything the old version stored has to open, and an
   older version on another device has to be able to sync with this one.
7. Comments in plain English and only where they help. No new packages.

## Words used here

- **Library**: books, notes, bookmarks, looked-up words, old plugin records,
  book files, covers, backgrounds and fonts, plus settings.
- **App storage mode**: the library is inside the app (IndexedDB, through
  `localforage` with its default settings).
- **Folder mode**: the library is in a folder the user picked. On when
  `ConfigService.getItem("isUseLocal") === "yes"`, asked again at every call,
  because it can change while the app runs.
- **Key**: every record has a `key`, a string, mostly made from the time.

## Records (`src/models`)

Each file has a class as its default export. Constructor arguments are in the
order given; fields have the same names.

| Class | Constructor arguments | Notes |
| --- | --- | --- |
| `Book` | key, name, author, description, md5, cover, format, publisher, size, page, path, charset, then optional: published, modified, identifier, language, subject, rights, isbn, layout | `size` and `page` are numbers, the rest strings. The optional ones are `""` when left out |
| `Bookmark` | bookKey, cfi, label, percentage, chapter | all strings |
| `Note` | bookKey, chapter, chapterIndex (number), text, cfi, range, notes, percentage, color, tag (list of strings), optional type | `notes` becomes `""` when empty. Also has `date` |
| `DictHistory` | bookKey, word, chapter, optional sentence | a looked-up word. `sentence` is `""` when left out. Also has `date` |
| `Collection` | key, name, books (list of keys) | |

- `Bookmark`, `Note` and `DictHistory` make their own `key`: the current time
  in milliseconds, as a string.
- `date` is `{ year, month, day }` in local time, months from 1.
- `Note.ts` also exports the type `NoteType` (`"text" | "markdown" | "html"`)
  and `normalizeNoteType(type?)`: those three stay, anything else is `"text"`.
- `Note.color` is `"<style>-<colour>"`, for example `underline-#ff0000`; notes
  from old versions have a number instead.
- A record of the notes table is a **highlight** when `notes` is `""`, an
  **annotation** (a drawing mark) when `notes` is the word `annotation`, and
  otherwise a **note**.
- `HtmlBook.ts` is only needed as long as something imports it; check, and
  drop it with its uses if nothing real is left.

## Where things are stored

| What | App storage mode (`localforage` key) | Folder mode |
| --- | --- | --- |
| Table `books`, `notes`, `bookmarks`, `words`, `plugins` | the table's name: a list of records | `config/<table>.db`, an SQLite file with that one table |
| Book file | the book's key: an `ArrayBuffer` | `book/<key>.<format in small letters>` |
| Cover | in the record: `book.cover` is a data URL | `cover/<key>.<image type>`; `cover` in the database is `""` |
| Background image | `background_<id>`: a data URL | `background/<id>.<ext>` |
| Font | `font_<key>`: a data URL | `font/<key>.<ext>` |

Settings are always in `localStorage`, through `ConfigService`.

The SQL statements and the conversion between records and rows are in
`src/utils/core/sqlStatement.ts` (`SqlStatement.sqlStatement`, `.jsonToSqlite`,
`.sqliteToJson`), with values named `@column`. sql.js is loaded by
`index.html` as `window.initSqlJs`; its files are under `./lib/sqljs-wasm/`.
Start it once and keep it. Databases may lack the newest columns: reading has
to work all the same.

## Tables (`DatabaseService`, default export, static methods)

`table` is one of the five names. All methods are asynchronous.

| Method | Does |
| --- | --- |
| `getAllRecords(table)` | every record, in stored order; `[]` when there are none, or when the folder can't be opened |
| `getRecord(key, table)` | one record or `null` |
| `getAllRecordKeys(table)` | the keys, in order |
| `getRecordsByBookKey(bookKey, table)`, `getRecordsByBookKeys(bookKeys, table)` | the records of those books, in stored order |
| `getRecordsByKeys(keys, table)` | in the order of `keys`, each once, unknown keys left out |
| `saveRecord(record, table, mark = true)` | replaces the record with the same key where it stands, else adds it at the end |
| `updateRecord(record, table, mark = true)` | replaces it; does nothing to the table when the key isn't there |
| `deleteRecord(key, table, mark = true)` | removes it |
| `deleteRecordsByBookKey(bookKey, table)` | removes all records of a book |
| `saveAllRecords(records, table, mark = true)` | the table becomes exactly this list |
| `deleteAllRecords(table, mark = true)` | removes the table: its key, or its file |
| `getDbBuffer(table)` | the table as an SQLite file (`ArrayBuffer`), also in app storage mode. `books` have an empty `cover` in it; the records in the library keep theirs |

A table that loses its last record is removed like `deleteAllRecords` does,
not saved as an empty one.

**Marks for sync.** With `mark`, a change is written down with
`ConfigService.setSyncRecord({ type: "database", catergory: "sqlite", name: table, key }, { operation, time })`
(`catergory` is spelled like that everywhere). `operation` is `save`,
`update` or `delete`; `time` is now, in milliseconds. Only the records that
changed are marked, never the rest of the table: marking everything made
deleted books come back from other devices.
`updateRecord` marks the key even when it isn't in the table.

**Never lose a table.** A method that changes a table reads it first. In
folder mode, "the file isn't there" means an empty table. Any other problem
(no access, a file that can't be read, a file that isn't a database) makes
the method fail and leaves the file alone. The same when writing fails.
Marks are only made after the change is stored. Changes to one table that are
started at the same moment must not undo each other: do them one after another.

## Library folder (`src/utils/file/localFile.ts`)

`LocalFileManager`, static methods, and `exportToLocalFile()`.

The folder is a browser folder handle (File System Access API). The Android
app has its own with the same shape: when `hasNativeFolder()` from
`src/utils/mobile/nativeFolder.ts` is true, use `pickNativeFolder()`,
`getNativeFolder()` and `forgetNativeFolder()` from there instead of the
picker and the database below.

A browser handle is remembered in IndexedDB: database `KoodoFileSystemDB`,
version 1, store `handles` (keys given from outside), key
`koodo_directory_handle`. Keep these names, or existing users lose their
library folder.

| Method | Does |
| --- | --- |
| `isSupported()` | is there a way to pick a folder |
| `requestDirectoryAccess()` | lets the user pick (read and write, starting in documents), remembers the folder, returns it; `null` when that didn't happen |
| `getPermissionStatus()` | `{ hasAccess, needsReauthorization, directoryName? }`: access works; the user has to allow it again (`"prompt"`); the folder's name. Without a folder: false, false |
| `ensureDirectoryAccess()` | called from a click: asks for access to the remembered folder again, or lets the user pick a new one |
| `clearStoredAccess()` | forgets the folder |
| `saveFile(name, content, folder?)` | writes text or an `ArrayBuffer`, makes missing folders (`a/b` works, slashes at the ends don't matter). `true`, or `false` when it failed |
| `readFile(name, folder?)` | an `ArrayBuffer`, or `null` |
| `readDatabase(name)` | a file in `config`: `null` when it isn't there, fails on every other problem |
| `fileExists(name, folder?)`, `deleteFile(name, folder?)` | `true` or `false` |
| `listFiles(folder?)` | file names, without folders; `[]` when it can't |

Permission can still say "granted" when the folder was moved or deleted, so
try to look into it as well. A folder that is gone, or for which access was
denied, is forgotten. Nothing here asks the user for access except
`requestDirectoryAccess` and `ensureDirectoryAccess`: browsers only allow it
after a click. Keep the opened handle, but check that access still holds.

`exportToLocalFile()` copies the library from the app into the folder: covers,
book files, all tables with records in them, backgrounds and fonts. The books
table goes **last**, because a folder with `config/books.db` counts as a
finished library. It fails when anything could not be written; the app then
stays with its own copy. Books without a file are skipped. It runs before
`isUseLocal` is switched on.

## Book files (`BookUtil`, default export)

| Name | Does |
| --- | --- |
| `openedInWindow` | `false`; `true` once the reader was opened in the app's own window |
| `addBook(key, format, buffer)`, `deleteBook(key, format)` | store or remove the file |
| `fetchBook(key, format, isArrayBuffer, path)` | the file, or `null`. The last two arguments no longer matter; they can go if every caller changes |
| `fetchAllBooks(books)` | a list of promises, one per book |
| `isBookExist(key, format, path, size?)` | is the file there |
| `isBookOffline(key)` | the same by key; `true` for a book that isn't in the library |
| `redirectBook(book)` | opens it, see below |
| `getBookNamesMapByKeys(keys)` | `{ key: name }` for the books that exist |
| `getBookKeysWithSort(field, order)` | `[{ key }]`, `order` is `ASC` or `DESC`. `name` and `author` compare as people do (`2` before `10`, small and capital letters alike, `localeCompare`), `key` keeps stored order or turns it round, other fields compare as numbers with nothing as 0 |
| `getBookByMd5(md5)` | the book or `null` |
| `getPDFBookByMd5(part)` | the first book whose checksum contains `part`; `null` for an empty part |
| `searchBooksByKeyword(word)` | books with it in name, author or key, small and capital letters alike |

Opening a book: a format `isEngineFormat` (`src/engine/metadata.ts`) doesn't
know gives the error "This format can't be opened any more", a colon and the
format in capitals. No file gives "Book not exists". Both messages have the id
`offline-book-<key>`. Otherwise the reader is at `#/read/<key>`: in the
installed app (`isTauri()` from `src/utils/opds/httpFetch.ts`) by setting
`location.hash` and `openedInWindow`, in a browser with `window.open` of the
same page with `#/read/<key>?title=<name>&file=<key>`.

## Covers (`CoverUtil`, default export)

- `getCover(book)`: in folder mode an object URL of the cover file; without
  one, and in app storage mode, `book.cover`.
- `isCoverExist(book)`: `false` without a book.
- `addCover(book)`: in folder mode writes `book.cover` (a data URL) as a file.
  In app storage mode it stays in the record, so nothing happens.
- `saveCover(fileName, dataUrl)`: puts a cover into the record of the book
  whose key is the file name up to the first dot. A restore calls it for many
  books at once.
- `deleteCover(key)`: folder mode only.
- `convertCoverBase64(url)`: `{ arrayBuffer, extension }` of a data URL, or of
  an address starting with `blob` or `http`, which is fetched. `jpg` is
  called `jpeg`.
- `base64ToFileType(url)`: the image type from a data URL (`jpg` stays
  `jpg`); for plain base64 text, from the first bytes (PNG, JPEG, GIF, BMP,
  TIFF, WebP, ICO), else `unknown`.
- `blobToBase64(blob)`: a data URL.

## Backgrounds and fonts

`BackgroundUtil` (default export). The list of ids is the list setting
`backgroundList`; the details of each are in the object setting
`customBackgrounds` under its id: `{ id, name, extension, textColor?, backgroundColor? }`.
Names: `convertDataUrl(url)` → `{ extension, arrayBuffer }` (here `jpeg` is
called `jpg`; `png` when unclear), `saveImage(id, url)`,
`loadImage(id, extension?)` → a data URL or `""` (type `image/jpeg` for `jpg`),
`deleteImage(id)`, `saveImageMeta(id, meta)`, `getImageMeta(id)` or `null`,
`deleteImageMeta(id)`, `getImageIds()`, `addImageId(id)`, `removeImageId(id)`,
`analyzeImageColors(url)` → `{ backgroundColor, textColor }`: the main colour
of the picture (package `color-thief-browser`, called with quality 10) and
black or white text, whichever reads better: with 0.2126 R + 0.7152 G +
0.0722 B over half, black. A picture that can't be read gives white with
black text.

`FontUtil` (default export, and the type `FontItem`: `{ label, value, type }`).
The list of keys is `fontList`, details are in `customFonts`.

- `normalizeFontName(fileName)`: without the extension, with spaces, dashes
  and dots as `_`. `getFontExtension(fileName)`: in small letters.
  `isValidFontExtension(ext)`: ttf, otf and woff.
- `isValidFont(buffer)`: can the browser load it (try `FontFace`). Files that
  fail are never installed.
- `saveFont(key, buffer, type)`, `loadFontArrayBuffer(key, type?)` or `null`,
  `getFontUrl(key)` (an object URL, or `""`), `deleteFont(key)`. The type comes
  from the font's details when it isn't given. Data URLs are
  `font/<type>`; woff2 may exist from older versions.
- `saveFontMeta`, `getFontMeta` (or `null`), `deleteFontMeta`, `getFontIds`,
  `addFontId`, `removeFontId`, `getInstalledFonts()` (details in list order).
- `isCustomFont(value)`: is it an installed font; not for `Built-in font`,
  nothing, or a value starting with `"` (a system font).
- `clearFontReferences(key)`: empties the reader settings `fontFamily`,
  `subFontFamily` and `systemFont` where they use this font.
- `getMergedFontOptions()`: `{ label, value }` for `Built-in font`, the
  bundled reading font (`src/utils/reader/readingDefaults.ts`), installed
  fonts other than that one, then system fonts if `askFontList()`
  (`src/utils/desktop/permissions.ts`) agrees.
- `notifyFontListChanged()`: a `font-list-changed` event on `window`.

## Settings and searching notes (`ConfigUtil`, default export)

- `getNotesByBookKeyAndTypeWithSort(bookKey, type, sort = "key", order = "DESC")`:
  `type` is `note`, `highlight`, `annotation` or `""` for all; an empty
  `bookKey` means every book; `sort` is `key` or `percentage`, as numbers.
- `searchNotesByKeyword(word, bookKey, type)`: in the note and in the text,
  small and capital letters alike, newest first; `type` is `note`, `highlight`
  or `""`.
- `getNoteWithTags(tags)`: notes that have all of them, newest first.
- `deleteTagFromNotes(tag)`: only the notes that had it are changed and marked.
- `dumpConfig("sync")`: all sync marks. `dumpConfig("config")`: the settings
  that have a value, as stored strings: the names in `CommonTool.configList`
  plus `dictList`, `backgroundList`, `fontList`, `readerConfig`,
  `customBackgrounds`, `customFonts`, `customDicts` and `CATALOG_CONFIG_KEYS`
  (`src/utils/catalog/catalogStore.ts`).
- The named export `BACKUP_SKIP_CONFIG_KEYS` (`allowScriptBooks`) lists
  settings that belong to one device: never written to a backup, never taken
  from one. They are permissions the user gave on that device.

## Backup and restore

`backup()` in `backup.ts` returns `"success"`, `"failed"` or `"cancel"` and
gives the file to `saveFile` (`saveFile.ts`), named
`ebuck-readeer-backup-<year>-<month>-<day>-<milliseconds>.zip` (no leading
zeros). `backupFromStorage()` makes it and returns the `Blob`. The zip has:

```
config/books.db notes.db bookmarks.db words.db plugins.db   always all five
config/config.json   dumpConfig("config")
config/sync.json     dumpConfig("sync")
book/<key>.<format>      cover/<key>.<type>
background/<id>.<ext>    font/<key>.<ext>
```

The same in both modes, so either can be restored into the other. Books
without a file and media that can't be read are left out.

`restore()` in `restore.ts` lets the user pick a `.zip` and returns
`"success"`, `"failed"` or `"cancel"`. While it works it shows
"Restoring..." with a percentage, as the loading message with id `backup`; the
caller shows the result. No `config/config.json` in the zip means it isn't one
of our backups: failed, with nothing changed.

1. Settings: every string in `config.json` is stored, except the skipped
   ones. Settings that aren't in the backup stay.
2. Tables: records are put together by key. The backup's version wins, records
   only the library has stay, new ones go to the end.
3. Files: books, covers, backgrounds and fonts go where the current mode keeps
   them. Covers may be jpg, jpeg, png, webp, gif or bmp.
4. When it is done, not cancelled, `generateSyncRecord()` marks everything
   again, so that the next sync sends it on.

If settings or tables can't be read it stops there and has failed. If single
files fail, it goes on with the others and reports failed.

## Exports (`src/utils/file/export.ts`)

Everything is handed to `saveFile`; the functions return its answer, or
`"failed"` after logging the problem.

- `exportBooks(books)`: a zip, `ebuck-readeer-Book-<stamp>.zip`. A failure
  also shows "Failed to export" (id `exporting`).
- `getBookName(book)`: `<name>.<format>`; with the reader setting
  `isExportOriginalName` on, the last part of `book.path` (either slash).
- `exportNotes(notes, books, format = "csv")` and `exportHighlights(...)`:
  formats csv, json, md, txt, html and pdf.
- `exportDictionaryHistory(words, books, format = "csv")`: csv and json.

`<stamp>` is `<year>-<month>-<day>-<milliseconds>`. One book gives one file,
`ebuck-readeer-Note-<stamp>.<format>` (`Highlight`, `Dictionary-History`).
Notes or highlights from several books (told apart by name) give
`ebuck-readeer-Note-<stamp>-<FORMAT>.zip` with `all.<format>` and one file per
book; characters Windows doesn't allow in names become `_`.

**Rows.** An exported note has the record's fields, in the record's order,
with these changes: `date` as `YYYY-MM-DD`, `tag` joined with commas, `color`
only the colour, `type` one of the three. After them come `styleType`,
`bookName`, `bookAuthor`, `bookMd5` and `exportType` (`note`). Highlights are
the same without `notes`, and `exportType` is `highlight`. Words keep their
fields and get the book fields and `dictionaryHistory`. A book that is gone is
"Unknown book" by "Unknown author", with no checksum. Numbers as colours are
turned into style and colour with `HighlightUtil` from `src/utils/core`.
See `compat/expected` for the exact order.

**CSV** starts with a byte order mark, has a header row, commas and `\n`.
**JSON** is indented by two. **Markdown and text**: see the saved results,
which have to match exactly. **HTML** is a page of its own, readable offline,
with the title "ebuck readeer - Notes" (or Highlights): per book its name and
author, per entry chapter, text, note and a line with date, colour and tags.
The tests only compare the title and the visible text; design it yourself.
**PDF** is that page on A4 with a margin of 1 cm, drawn with
`window.html2canvas` and put together with `window.PDFLib` (both loaded by
`index.html`), cut into as many pages as needed. Without html2canvas the HTML
is saved instead, with `.html` in its name.

## Importing notes (`importNotesData()` in `src/utils/file/import.ts`)

Lets the user pick one or more `.csv` or `.json` files. Returns `"cancel"`,
`"failed"`, or `{ result: "success", imported, skipped }`; the caller shows
the numbers. "Failed to import" when files can't be read, "Invalid data" when
any file has no usable records; then nothing at all is imported.

- JSON: a list of objects. CSV: a header with `key`, at least one row; quoted
  cells with commas, line breaks and doubled quotes; a byte order mark and
  `\r` don't matter.
- What a row is: `exportType` if it is one of ours; else with a `word`, a
  looked-up word; with `notes`, a note; with `text`, a highlight; else the
  file is invalid. So is a row without a `key`.
- Values go back to how they are stored: `date` from `YYYY-MM-DD` (more may
  follow) or an object, today when unclear; `tag` from a list or comma text,
  trimmed, without empty ones; `color` from `styleType` and `color`, or as it
  is when it has a dash, else `background-#FEF3CD`; `percentage` a string,
  `"0"` when missing; `chapterIndex` a number; the rest strings. Only the
  record's own fields are stored.
- The book: by `bookKey`, else by `bookMd5`, which then changes the record's
  `bookKey`. If any book is missing, nothing is imported and a window says
  "The book {{name}} is not found in the library, please import the original
  book before importing", with the names (or "Unknown book").
- Keys the library already has are skipped and counted.

## Importing books (`src/components/importLocal`)

The Import button in the header, with an arrow that opens a menu: Import
folder, From OPDS, From URL. A new component may look different, but should fit the
app's design (`src/components/ui`, `public/assets/styles/theme.css`): use what
is there now as the measure, and take a screenshot of the button and its menu,
wide and narrow, before removing the old one. What other code and the tests
use: the file input with id `import-book-box`; the classes `import-from-local`,
`more-import-option`, `more-options-dropdown` and `more-option-item`; the
property `handleDrag(false)`, called on a drop; and `handleImportBookFunc` in
the store, which is given a function `(file: File) => Promise<void>` that
Discover and the library page use to import.

- The button picks files, several at once, of the types in `supportedFormats`;
  files can also be dropped on it (`react-dropzone`). "Import folder" takes the
  supported files of a folder. "From OPDS" goes to Discover
  (`handleMode("discover")`, `/manager/discover`).
- Files are handled one after another. Per file: checksum; a book with the
  same one gives "Duplicate book" or, when it is in the trash, "Duplicate book
  in trash bin"; then `readImportRecord` (`src/engine/importRecord.ts`) with
  the name without extension, the extension, checksum, size,
  `file.path || file.name`, the data, and a way to ask for a PDF's password
  ("This PDF needs a password", then "Incorrect password, please try again").
  Problems give "Import failed: <name>".
- Then: message "Importing: <name>" (id `add-book`), store the file and the
  cover, add the book to the list setting `recentBooks`, make it the store's
  current book (`handleReadingBook`), save the record, fetch the books again
  (`handleFetchBooks`), and, while a shelf is open (`mode === "shelf"`), put it
  on that shelf (`shelfTitle`, map setting `shelfList`). "Addition successful:
  <name>", names cut to 50 characters. The library is shown (`/manager/home`),
  unless the user is on Discover.
- **From URL** asks for an address ("Enter book download URL or article URL",
  hint `https://`); only http and https, else "Please enter a valid http or
  https URL". If the address ends in a supported book type other than HTML the file is
  downloaded, with progress in percent, or in KB when the size isn't known
  ("Downloading: …", id `url-download`, at the bottom). Anything else is read as
  an article: the main text with `@mozilla/readability`, or the whole page;
  the title from the article, the page, or the address; links and pictures
  made absolute and pictures put into the page (also those with their address
  in `data-src`, `data-original` or `data-lazy-src`); cleaned with DOMPurify; saved
  as an HTML book named after the title, with the address as its `path`.
  Something that isn't text gives "Unsupported file format: <type>", a bad
  answer "HTTP <number>", both after "Import failed: ".

## Shared helpers (`src/utils/common.ts`)

Split this file by subject. Suggested: `utils/ui/dialogs.ts`,
`utils/ui/menuPosition.ts`, `utils/ui/sanitize.ts`, `utils/desktop/links.ts`,
`utils/storage/syncRecords.ts`, `utils/reader/bookKind.ts`, `utils/format.ts`.
List the new files in `compat/where.mjs`. Before that, check with `tsc` and a
search in the callers what is still used.

- `supportedFormats`: epub, pdf, txt, mobi, azw3, azw, htm, html, xhtml, docx,
  md, fb2, fbz, cbz, each with a dot. `HighlightValue`: `{ styleType, color }`.
- `calculateFileMD5(file)`: MD5 in hex (package `crypto-js`).
- Windows made with `window.vex.dialog`, button words translated:
  - `vexPromptAsync(message, placeholder = "", value = "")`: the text, or
    `false` when cancelled. The message is shown as text, not HTML.
  - `vexTextareaAsync(message, value = "")`: the same with a large field; the
    message is translated and its line breaks kept.
  - `vexComfirmAsync(message, yes = "Confirm", no = "Cancel")`: `true` or
    `false`; the message is translated and may have HTML; wide
    (`custom-confirm-width`). Nothing passes a tutorial address any more: no
    need for that.
  - `vexOpenAsync(fields, message, labels?)`: a form with one line per entry of
    `fields`; the answers by name, or `false`. A value with `[` is a hint, not
    a value; it can also be `{ type, placeholder, value }`.
- `confirmBrowserStorageWarningAsync(choosing = false)`: tells new users of the
  web version once that the browser may clear their data. `true` straight away
  in the installed app, without `isNewUser` = `yes`, or when
  `isStorageWarningShown` is `yes`. When `choosing`, "Think about it" gives
  `false` and asks again next time, "Still insist" goes on. Otherwise
  "Download desktop app" opens `RELEASES_URL`, "I understand" goes on. Take the
  message text from `en.json` (it starts with "Your data is stored in the
  browser cache").
- `openExternalUrl(url)`: `openInUserBrowser` (`src/utils/desktop/externalLinks.ts`)
  in the installed app, else `window.open`.
- `initExternalLinkGuard()`: clicks (also with the middle button) on links in
  the page never leave the app. Links inside the app (`#…`) work; http, https
  and mailto links ask first ("Do you want to open this link in browser", with
  the address), one window at a time; others do nothing. The installed app has
  its own question, in `openInUserBrowser`.
- `sanitizeUnsafeHtml(html, config?)`: DOMPurify, without `style` elements and
  attributes, because this text is shown inside the app. `config` is added.
- `getFileNameWithoutExtension(path, fallback = "")`,
  `formatTimestamp(ms)` (the local short date, `""` for nothing),
  `formatDateToDay(text)` (`2024/1/2…` → `2024-01-02`, other text unchanged),
  `trimSpecialCharacters(text)` (no signs or spaces at either end),
  `parseColorInput(text)` (`#rgb`, `#rrggbb`, `rgb()`, `rgba()` → `#rrggbb` or
  `null`), `getPdfPassword(book)` (from `protected PDF: #…#` in the
  description of a PDF).
- `throttle(func, wait = 300)`: runs at once, then at most once per `wait`,
  with one more call at the end. That one uses what was passed first during
  the wait.
- `getStorageLocation()` (setting `storageLocation`), `reloadManager()`
  (reloads the page), `loadFontData()` (system fonts from
  `window.queryLocalFonts` as `{ label, value }`, `[]` without it; the value is
  full name, postscript name and family, each in double quotes, with `, `).
- `generateSyncRecord()`: throws away all marks and marks what is there now.
  Every record of every table as `save`. As `update`: the list settings
  themeColors, recentBooks, deletedBooks, favoriteBooks and noteTags when they
  have entries (`catergory: "listConfig"`, name `general`); each entry of
  readingTime, recordLocation, pdfCrop and bookCollection (`objectConfig`) and
  each shelf of `shelfList` except `New` (`mapConfig`).
- `clearAllData()`: empties `localStorage`, `sessionStorage` and `localforage`,
  but keeps `fingerPrint`. Files in a library folder stay.
- `TextRule` and `getTextRules(bookKey?)`: rules (`textRuleList`, `textRules`)
  for all books, and those for this one.
- `isReadingRawPDF(book)`: a PDF that isn't in the list `convertPDFBooks`.
  `isPaginatedBook(book)`: such a PDF, a comic (`CB…`), PPT(X), (O)XPS, DJVU,
  DJV, OFD, or an EPUB, MOBI, AZW3, AZW or UMD with the layout
  `pre-paginated`; `false` without a format.
- `removeCollectionToTrash(key)`: its books, and those of collections inside
  it, go to `deletedBooks` and leave `favoriteBooks`; the collections are
  dissolved (`CollectionUtil`).
- `migrateConfig()`, run at start: the theme colours blue, green, red and
  purple become `#0179CA`, `#008F91`, `#F16464` and `#6867D1`; `isUseLocal`
  moves from the reader settings to its own; then `clearKoodoServiceConfig()`
  and `clearAppLock()`.
- Menus: `CONTEXT_MENU_WIDTH` 200, `CONTEXT_MENU_ITEM_HEIGHT` 33,
  `CONTEXT_MENU_PADDING` 5, `SUBMENU_GAP` 195; `estimateMenuHeight(items)`;
  `clampMenuPosition(left, top, width, height, viewport?)` keeps a menu 8 from
  the window's edges (top and left win when it is too large);
  `getSubmenuPosition(left, top, itemHeight, width, height, viewport?)` opens
  level with the item, or upwards from its lower edge when there is no room;
  `shouldSubmenuOpenLeft(left, width, viewport?)`.
- `TEXT_COLORS`: the eight colours of text marks, as in the saved results.

`upgradeConfig()` in `src/utils/file/common.ts` runs once (`isUpgradedConfig`):
removes the shelf `New`; fills an empty `sortedShelfList` from the shelves;
copies `noteSortCode` and `bookSortCode` into the reader settings; turns
positions in `pdfjs.history` (`files[]`, with `fingerprint` and `page` from 1)
into `recordLocation` entries of the matching PDF: all of the entry, plus
`chapterDocIndex` (page − 1, as text) and `chapterHref` (`title` + that). It
returns `true`, or `false` after a problem, and then runs again next time.

## Stored secrets (`TokenService`, default export)

Only `getToken(key)` (or `null`) and `deleteToken(key)` are used by the app
now, by `removedFeatures.ts`; the tests also use `setToken(key, value)`. All
secrets are one object, as JSON text, in `localStorage` under
`encryptedToken`: a JSON Web Token, HS256, header `{"alg":"HS256","typ":"JWT"}`
in that order, with the JSON text (as a JSON string) for its payload. The
signing key is the base64 text of the SHA-256 of `fingerPrint`. That is a
setting with 32 hex characters, made (package `uuid`) when missing. A token with a
wrong signature counts as empty.
Without `crypto.subtle`: `CommonTool.simpleEncrypt`/`simpleDecrypt` with the
same key, whose hash then comes from `CommonTool.jsDigestSHA256`.

## Do differently from the old code

The old code got these wrong. The steps named `fix: …` in `compat/fixes.mjs`
check them.

1. Backgrounds and fonts were written to a backup but never restored.
2. They weren't copied when the library moved to a folder.
3. A write to the library folder that failed was reported as done.
4. When the notes couldn't be read for a moment while a book was being
   deleted, the whole notes table was deleted.
5. In folder mode a book could get, or delete, the cover of another book whose
   key starts with the same digits.
6. A CSV cell with quotes, but no comma or line break, came back changed.
7. Tags could put markup into an exported HTML page.
8. The old desktop settings `isImportPath` and `isPreventAdd`, which have no
   switch any more but can come from an old backup, made imports skip the
   book's file. Ignore them: a file is always stored. With them goes the
   "open the imported book right away" path, which nothing starts any more.
9. In an article imported from an address, links and pictures with a relative
   address pointed at the app instead of the site, so those pictures were
   missing.
10. `vexPromptAsync` showed characters such as `<` and `&` as codes.

11. Every background picture got white with black text, because
    `color-thief-browser` always fails in this app.

Points 9 to 11 are checked by the normal steps: the saved results were
corrected for them, and for point 1.

## Order of work

Storage first (tables, SQLite files, library folder, secrets, models), then
book files and covers, backgrounds and fonts, settings and notes search,
backup and restore, exports, notes import, helpers, and book import last.
After each part: `yarn typecheck`, `yarn test`, and the comparison
(`compat/README.md`). Commit each part.

At the end: every step passes, `yarn build` works, text keys nothing uses any
more are removed from all files in `src/assets/locales`, and
`docs/ROADMAP.md` ("Replacing Koodo's code") and `AGENTS.md` are up to date.
