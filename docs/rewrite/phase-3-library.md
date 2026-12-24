# Phase 3: the library

What the library's pages do and look like, written down so that they can be
written again without looking at the old code. It says what has to happen,
which names the rest of the app uses, and what is stored. How to write it is
up to whoever writes it.

`compat/ui/` holds the matching tests: they compare the new pages with results
saved from the old ones. Where this text and those results differ, the results
win, except for the points under "Do differently from the old code".
Pictures of the parts that keep their look were in `docs/rewrite/phase-3/`; they
were deleted when this phase was done.

## Rules for writing the new code

1. **Never open the old versions of these files**: not in the working tree,
   not in git history (`git show`, `git diff`, `git blame`, `git log -p`),
   not on GitHub (this fork or Koodo Reader's own repository), and not
   through tools that print them, such as `grep` over the whole of `src`.
   Exclude them when searching. Listing file names is fine.

   ```
   src/pages/manager/component.tsx     src/pages/manager/manager.css
   src/containers/header/*             src/containers/sidebar/*
   src/containers/lists/**             src/router/*
   src/components/selectBook/*         src/components/collectionItem/*
   src/components/bookItem/*           src/components/bookCardItem/*
   src/components/bookCoverItem/*      src/components/bookListItem/*
   src/components/bookCoverFrame/*     src/components/searchBox/*
   src/components/noteTag/*            src/components/noteContent/*
   src/components/collectionCover/*    src/components/deleteIcon/*
   src/components/emptyCover/*         src/components/viewMode/*
   src/utils/reader/bookDrag.ts        src/utils/reader/bookConfigCache.ts
   src/utils/hooks/useLatest.ts        src/constants/coverTheme.ts
   src/constants/viewMode.tsx          src/constants/emptyList.tsx
   ```

2. Delete an old file with `git rm` before writing its replacement, so it is
   never read to be overwritten. `tsc` then names whatever is still missing.
   Look at `git status` and `git diff --stat`, never at the diff of a deleted
   file.
3. This project's own work may be read: `src/pages/manager/appShell.css`,
   `src/pages/openReader`, `src/engine`, `src/components/ui`,
   `src/components/{bookProgress,librarySwitcher,sideColumn,titleBar,importLocal}`,
   `src/containers/{home,journal,discover,readingList,readingOverview,bottomNav,emptyPage}`,
   `src/utils` (without the files above), `public/assets/styles/theme.css`
   lines 1 to 140 (the design tokens), `compat`.
4. `src/store/useAppStore.ts` is Koodo's and gets its turn in phase 6. Read it
   for names and types, change it only where this text says so, and don't copy
   from it. The same goes for dialogs (`src/components/dialogs`, phase 4) and
   popups (phase 5): open them only at the places that use this code.
5. If something can't be worked out from here, from the callers or from the
   tests, write the question down and ask. Don't look at the old file.
6. Class names, `id`s and signatures in this text are used by other files or
   by the tests. Keep them, or change every user. All other names are free,
   and so is the way the files are split.
7. No setting or record changes its form: older versions on other devices sync
   with this one.
8. Comments in plain English and only where they help. No new packages. Every
   visible text goes through `t()`/`Trans`; keys are the English texts in
   `src/assets/locales/en.json`. A new key goes into all 41 files.

## Words used here

- **Store**: `useAppStore` (Zustand). `useAppStore((s) => s.sidebar.mode)`.
- **Reader setting**: `ConfigService.getReaderConfig(name)`/`setReaderConfig`,
  strings, mostly `"yes"`/`"no"`. An unset one is falsy.
- **List / object / map setting**: `getAllListConfig` / `getAllObjectConfig` /
  `getAllMapConfig` and their friends in `src/utils/core/configService.ts`.
- **Collection**: a group of books shown as one tile. Made and changed with
  `CollectionUtil` (`src/utils/core`). Its key looks like a book's key;
  `collectionUtil.isCollection(key)` tells them apart.
- **Trash**: keys of books and collections in the list setting `deletedBooks`.
- **Catalog entry**: a wishlist or read book without a file
  (`src/utils/catalog`).
- **Mode** (`sidebar.mode`): which page is open: `dashboard`, `discover`,
  `home`, `wishlist`, `read`, `favorite`, `trash`, `journal`, `note`,
  `highlight`, `stats`, `shelf`. It equals the last part of the address
  `#/manager/<mode>`; only `/manager/empty` keeps the mode it came from.

## Start and addresses (`src/router/index.tsx`, default export)

Drawn by `src/index.tsx`. A `HashRouter` with `TitleBar` above the pages:

| Address | Page |
| --- | --- |
| `/manager/*` | the library (below) |
| `/stats` | goes to `/manager/stats` |
| `/read/:key` | `src/pages/openReader` |
| `/:format/:key` | links of the old reader: go to `/read/:key`, with the search part |
| `/ui-preview` | `src/pages/uiPreview`, loaded only in development and left out of builds |
| anything else | goes to `/manager/dashboard` |

These replace the address, so Back doesn't return to them.

Pages under `/manager/`: `dashboard` Home, `journal`, `stats` (`src/pages/stats`),
`discover`, `empty` (`containers/emptyPage`), `note` and `highlight` (notes
list), `home`, `shelf` and `favorite` (book list), `wishlist` and `read`
(`ReadingList`'s two exports), `trash`.

**Language.** `changeLanguage(code)` from `src/i18n`. The saved reader setting
`lang` wins; the old values `zh` and `cht` mean `zhCN` and `zhTW` (the saved
value stays). Without one, take it from `navigator.language` and save it: the
languages are the files in `src/assets/locales`; the app's codes are the file
names without the dash (`zhCN`, `zhTW`, `zhMO`, `ptBR`). `zh-SG` is `zhCN`,
`zh-HK` is `zhTW`, `pt-BR` and plain `pt` are `ptBR`, `pt-PT` is `pt`,
everything unknown `en`. See point 13 under "Do differently".

## The library's frame (`src/pages/manager`, default export)

`<div class="manager app-shell">`, plus `is-rail` when the sidebar is narrow.
Layout is in `appShell.css`, which stays. Inside, in this order as far as it
matters for stacking:

- `<Tooltip id="my-tooltip">` from `react-tooltip`, above panels (z-index 25).
  Elements ask for a tip with `data-tooltip-id="my-tooltip"` and
  `data-tooltip-content`.
- The note editor `popups/popupNote` in `<div class="popup-box-container">`
  (left margin 0, height 360px) while `manager.isShowPopupNote`.
  Its props are typed there (`chapterDocIndex` 0 and `chapter` "" here).
- `Sidebar`, then `Toaster` from `react-hot-toast`: 16px from the top plus
  `var(--titlebar-h, 0px)`; long words wrap.
- `Header`.
- Dialogs from `components/dialogs`, each only while its flag is on:

  | Flag in the store | Component |
  | --- | --- |
  | `book.isOpenDeleteDialog` | `deleteDialog`, without props |
  | `book.isOpenDissolveDialog` | `deleteDialog` for dissolving, below |
  | `book.isOpenEditDialog`, `book.isOpenAddDialog` | `editDialog`, `addDialog` |
  | `manager.isShowLoading`, `manager.isSortDisplay`, `manager.isDetailDialog` | loading, sort and detail dialogs |
  | `manager.isSettingOpen` | the settings dialog |
  | `backupPage.isOpenLocalFileDialog`, `backupPage.isOpenSortShelfDialog` | `localFileDialog`, `sortShelfDialog` |
  | `collection.isOpenCollectionDialog`, `…CollectionDetailDialog`, `…AddCollectionDialog` | the three collection dialogs |

  Find the folders with `ls`.

  *Dissolving* is `deleteDialog` with the props `name` (`book.currentBook.name`),
  `title` "Dissolve collection", `description` "The collection will be removed
  and all books will be kept in your library.", `confirmText` "Dissolve",
  `successText` "Dissolve successful", `handleClose`
  (`handleDissolveDialog(false)`) and `handleConfirm`:
  `collectionUtil.dissolveCollection(currentBook.key)`, then fetch books.
- The backdrop, below.
- `<main class="app-shell__main">` with the page.
- From 1280px on: `SideColumn` with `ReadingOverview`, on `/manager/journal`
  without it.
- `BottomNav` (it hides itself on wide windows).

**On start** (once): `handleReadingState(false)`; fetch books, notes,
bookmarks, assistants, both sort codes and the view mode with the store's
`handleFetch…`. If the reader setting `startupShelf` names a shelf that still
exists, open it: `handleShelf(name)`, mode `shelf`, `/manager/shelf`.

**While books load.** The number of books is kept in the reader setting
`totalBooks`. While the store has no books yet and that number isn't 0, the
page area stays empty instead of saying that the library is empty.

**Backdrop.** `<div class="drag-background">` covers the page while settings
are open, while `backupPage.isOpenImportDialog`, or while files are dragged
over the window. A click on it closes all of them (and edit, delete, add,
detail, loading, shelf and sort dialogs).

**Files from outside.** Dragging files over the window (`isExternalFileDragEvent`,
below) shows the backdrop with "Drop your books here". Dropping: take files
and everything in dropped folders (`webkitGetAsEntry`; `readEntries` has to be
called until it returns nothing). A file whose ending isn't in
`supportedFormats` (`src/utils/file/formats.ts`) gives `toast.error`
"Unsupported file format" + `: .ending`. The others go one after another to
the store's `importBookFunc(file)`; after the last, `cloudSyncFunc()` if there
is one. Always stop the browser from opening the file.

**Escape** (while `manager.isSelectBook`) leaves selection mode, unless a dialog or menu is open, text is
being composed, or something else has already used the key.

## Header (`containers/header`)

`<div class="header">`. Styles that start with `.app-shell` in `appShell.css`
place and colour it; the picture and `look:` steps have the sizes.

- `.header-search-container` with the search field (below).
- `.setting-icon-parrent` (sic) with two `.setting-icon-container`: sort
  (`.header-sort-icon`, a real button named "Sort by") and sync
  (`.header-sync-button`, named "Sync").
- `ImportLocal` in its place at the right; it takes `handleDrag(isDragging)`.

**Sort** toggles `handleSortDisplay(true/false)`; the sort dialog appears under
it. It closes when the pointer leaves the dialog and on a second click.

**Sync.** Without `isSyncConfigured()` (`src/utils/sync`): `toast` "Set up sync
first" and Settings open at `sync` (`handleSettingMode`, `handleSetting(true)`).
Otherwise `syncNow()`; the icon turns (`.icon-rotate`) and the button is
disabled meanwhile. Then `toast.success` "Sync finished" + ` · Received n ·
Sent n` at `bottom-center`, or the error's message there, and books are
fetched again if something was received. Look at `src/utils/sync` for what
these return.

**Quiet sync**: `autoSync()` when sync is set up and the automatic one is on;
only the turning icon shows. It is registered in the store with
`handleCloudSyncFunc` (other code calls `cloudSyncFunc`), and runs at start and
when the window becomes visible while the reader setting `isFinishWebReading` is
`"yes"` (set it to `"no"`: a book was read in another tab; also fetch books).

**On start** (once), after `upgradeConfig()`:

1. Where the library is (`ConfigService.getItem("isUseLocal")`). Never set, and
   folders are supported: ask with
   `handleLocalFileDialog(true)`. Set to `"yes"`, but `getPermissionStatus()`
   has no `directoryName`, `needsReauthorization`, or no `hasAccess`: ask too.
   Otherwise, if folders aren't supported:
   `confirmBrowserStorageWarningAsync()` (`utils/ui/dialogs`), and wait for it.
   `LocalFileManager` (`utils/file/localFile.ts`) has `isSupported()` and
   `getPermissionStatus()`.
2. Quiet sync.
3. When the reader setting `isOpenBook` is `"yes"` and no book is open: open
   the first of `recentBooks`, once per start of the app (not again when the
   library is shown again after reading). For a collection, or a book in one,
   open the collection's dialog instead:
   `handleReadingBook(collectionUtil.getCollectionAsBook(collection))`,
   `handleCurrentCollectionKey(key)`, `handleCollectionDetailDialog(true)`. A key that no longer exists: nothing.

## Search field (`components/searchBox`)

`input.header-search-box`, and `button.header-search-text` with the icon
`.icon-search` (or `.icon-close` while results show). Enter or the button
searches; with results showing, the button empties the field and ends the
search. An empty search ends it too.

- Placeholder: "Search my notes" on `note`, "Search my highlights" on
  `highlight`, otherwise "Search my library".
- On `note`/`highlight`: `ConfigUtil.searchNotesByKeyword(text, "", mode)`.
- Otherwise `BookUtil.searchBooksByKeyword(text)` plus the collections whose
  name contains the text (any case). Nothing from the trash.
- `handleSearchKeyword`, `handleSearchResults`, `handleSearch(true)`. From a
  page that has no list (anything but home, shelf, favorite, note, highlight)
  go to `/manager/home` first, with that mode and without a shelf.

## Sidebar (`containers/sidebar`)

`<nav class="app-nav">`. 240px wide, 76px when narrow (`.is-rail` on the
frame). Below 768px it is hidden, and from 768 to 1023px always narrow, without
the button (`src/utils/hooks/useMediaQuery.ts`, this project's own;
`cards-narrow.png`). Icons come from
`components/ui/icon`.

- `.app-nav__top`: the logo (`button.app-nav__brand`, name "ebuck readeer –
  Home", goes to `dashboard`; narrow: only the deer) and an `IconButton`
  "Collapse sidebar" / "Expand sidebar". Reader setting `isCollapsed`; store
  `handleCollapse`.
- `.app-nav__scroll` with the groups, each a `.app-nav__group` with
  `.app-nav__group-title` and `ul.app-nav__list`:
  - no title: Home (`dashboard`), Discover (`discover`)
  - "Library": Books (`home`), Wishlist (`wishlist`), Read (`read`), Favorites
    (`favorite`), Trash (key "Deleted Books", `trash`)
  - "Journal": Overview (`journal`), Notes (`note`), Highlights
    (`highlight`), Reading Stats (`stats`)
  - "Shelf": the shelves; hidden when narrow
- `.app-nav__bottom` with Settings (`handleSetting(true)`).

Every entry is a button with `id="sidebar-<mode>"` (`sidebar-<shelf name>` for
a shelf, `sidebar-settings`), `aria-current="page"` when open, `is-active` for
its look, and, when narrow, its name as `aria-label` and tip.

Opening an entry ends the search and the selection
(`handleSearch(false)`, `handleSelectBook(false)`, `handleSelectedBooks([])`),
sets the shelf (`handleShelf(name)`, `""` for the others) and the mode, and
goes to the address.

**Shelves.** Order: `sortedShelfList` (list setting), then shelves of
`shelfList` (map setting: name → book keys) that aren't in it. With the reader
setting `isShowShelfBookCount` = `"yes"` each shows how many of its books are
in the library (existing, not in the trash). The title folds the list
(`aria-expanded`). Two buttons beside it:

- "New shelf": a field (`id="sidebar-new-shelf"`, focused) with a "Confirm"
  button. The characters `[ ] { } " , : / \ | < > * ?` are dropped as they are
  typed. Enter or the button makes the shelf; Escape or leaving an empty field
  closes. Empty: `toast.error` "Shelf Title is Empty"; exists: `toast.error`
  "Duplicate shelf" and the field stays. Otherwise
  `setListConfig(name, "sortedShelfList")` (puts it first),
  `setOneMapConfig(name, [], "shelfList")`, `toast.success` "Created
  successfully".
- "Manage shelf": `handleSortShelfDialog(true)`.

**Dropping books** on Favorites, Trash or a shelf (`addBooksToFavorite`,
`moveBooksToTrash`, `addBooksToShelf`): collections in the data count for
Favorites and Trash, not for shelves. Something was added: `toast.success`
"Addition successful" (Trash: "Deletion successful"), fetch books, end the
selection, and open that page. Nothing was new: `toast.error` "Duplicate book"
(Trash: "Duplicate book in trash bin"), and stay. While books are over an entry
it has `is-drop-target`.

## Book list (`containers/lists/bookList`)

For `home`, `shelf` and `favorite`.

```
div.book-list-header
  LibrarySwitcher                      not in a search or while selecting
  h1, p                                title and "{{count}} books"
  div.booklist-manage-container        the selection bar, instead of h1 and p
  div.book-list-header-right
    input.book-card-scale-slider       only in the card view
    div.book-list-view                 the view buttons
  div.book-list-filters                chips; hidden while selecting
div.book-list-container-parent
  div.book-list-container
    ul/div.book-list-item-box          this one scrolls
      the tiles, then CatalogSearchResults in a search
```

`appShell.css` needs `.book-list-header` and `.book-list-container-parent` to
be children of `main`.

**Which books**, from the store (`manager.books`, already sorted and without
the trash):

- in a search: `manager.searchResults`
- favorite: those in `favoriteBooks`, in that list's order (newest first)
- shelf: those on `sidebar.shelfTitle`, in the library's order
- home: all; with the reader setting `isHideShelfBook` = `"yes"`, without
  those on any shelf (also inside collections)

Then: a book that belongs to a collection that isn't in the trash is replaced
by the collection, once, at the place of its first book. In `home` without a
search empty collections are listed too. Pinned ones (`topBooks`, last pinned
first) go to the front. The chip filters last: "All", "Reading"
(more than 0 and less than 1), "Unread",
"Finished"; for collections `getCollectionReadingStatus`. The steps in
`compat/ui/steps.mjs` show all of these.

**Title**: "Search results", "Favorites", the shelf's name, or "Library". The
number counts the books in collections, not the collections, plus the catalog
entries in a search.

**Nothing to show**:

- the page itself has no books: `/manager/empty`, keeping the mode;
- a filter matches nothing: stay; "No books match this filter" and a button
  "Show all books", inside the list;
- a search finds nothing: "No books found";
- in a search, `CatalogSearchResults` (`containers/readingList/searchResults`,
  prop `records`) shows the catalog entries that `searchRecords` finds:
  `(useCatalogBooks(), manager.searchKeyword, chip, keys of the found books)`,
  see `src/utils/catalog/matching.ts`.

**Views.** `manager.viewMode` / `handleFetchViewMode`, reader setting
`viewMode`: `card`, `list`, `cover`. Three buttons (`button.card-list-mode`,
`is-active`, `aria-pressed`, names "Card", "List", "Cover") in
`.book-list-view`. The slider (`aria-label` "Cover size", 0.6 to 2, steps of
0.05) sets `cardScale`; the list gets it as the CSS variable `--card-scale`.

**Long lists.** A library can have thousands of books, and the store's entries
are light: the full record comes from `DatabaseService.getRecordsByKeys` for
the ones that are drawn. Draw only the rows in sight plus two before and after,
load more within 300px of the end, and keep the scrollbar right. Rows differ in
height (titles of one or two lines, collections), and items per row change with
the window and the slider. Keep the place when the window is resized, when a
book's record changes, and when dialogs open. Go to the top when the page,
shelf, search or filter changes. Put the calculations into a file of their own
with unit tests (Vitest, `*.test.ts`).

`manager.refreshBookKey` names a book whose record or cover changed: read it
again, then `handleRefreshBookCover("")`.

## Tiles

One hook or helper for what all tiles do; one component for each look. The
component in `components/bookCardItem` (default export) is also used by
`collectionDetailDialog`, with only `{ book, cardScale: 1, isSelected: false }`;
there it is no part of a list, so a click opens and there is no range.

| | card | list | cover |
| --- | --- | --- | --- |
| outer | `.book-list-item` | `.book-list-item-container` | `.book-list-cover-item` |
| cover | `.book-item-cover` | `.book-item-list-cover` | `.book-cover-item-cover` |
| title, author | `.book-item-title`, `.book-item-author` | | `.book-cover-item-title`, `.book-cover-item-author` |
| description | | | `.book-cover-item-desc` |

All: `.book-selected-icon` (tick), `BookProgress`, `.book-more-action` (three
dots), `.book-status-actions` with heart and pin icons, `is-selected` when
chosen, `is-drop-target` with a book over it.

- **Cover.** `CoverUtil.isCoverExist(book)` and `CoverUtil.getCover(book)`
  (`src/utils/file/coverUtil.ts`). An address that is a file (no `data:`,
  `blob:` or `http`) gets `?t=<time>`, or a changed cover would look the same.
  No cover, or for a PDF with `isDisablePDFCover` = `"yes"`: `BookCover` of
  `components/ui` draws one (`.is-generated` on the cover). Drawing a cover
  never blocks the list. Otherwise an `img` that can't be dragged by itself.
  Reader settings: `isDisableCrop` = `"yes"` shows the whole picture (box 168px
  high instead of 150, times the scale, picture at the bottom);
  `isEnableBookSpine` = `"yes"` draws a book's spine over the left edge
  (`cards-spine.png`).
- **Text.** Title is the book's name; with `isUseOriginalName` = `"yes"` the
  file name from `path` without its ending. Author left out in `card` and
  `list` when unknown, "Unknown author" in `cover`. `cover` also has the
  publisher, if any, and the description as plain text (parse it with
  `DOMParser`, never put it into the page as HTML). A cloud icon shows when the
  book's file isn't on this device (`await BookUtil.isBookOffline(key)` is
  `false`).
- **Name** for screen readers, on what opens the book (a button, or role and
  key handling of one): title, author, separated by a comma.
- **Click**: `handleReadingBook(book)`, then `BookUtil.redirectBook(book)`.
  While selecting: choose or drop it. In the trash: nothing.
- **Tick**: button, "Select", `aria-pressed`. Appears on hover and focus, always
  while selecting. Starts selection mode with this book.
- **Shift+click** while selecting: everything from the last clicked one to this
  is chosen in place of the last range; order as on the screen.
- **Three dots and right click** (long press on touch gives the same):
  `handleReadingBook(book)`, then `ActionDialog` at the pointer. Place it with
  `src/utils/ui/menuPosition.ts`; it takes `left` and `top`. One menu is open at
  a time: it is drawn while `book.isOpenActionDialog` (`handleActionDialog`)
  for the tile whose key is `book.currentBook.key`. In the trash it shows its trash version by
  itself.
- **Drag**: `setBookDragData` with the book's key, or with all chosen ones if it
  is one of them. The cover is the drag picture. Not in the trash, not on
  touch.
- **Drop on a book**: other books only. `handleCollectionDialogBooks([this
  one, …dropped])`, `handleAddCollectionDialog(true)`. Collections in the data
  are left out; nothing left or only itself: nothing happens.

**Collections** (`components/collectionItem`) have the same outer classes, tick,
menu, drag, heart and pin.

- Covers of the last four in its `books`, last one first, in a 2×2 grid; the
  number of books; name; "{{count}} books"; `BookProgress` with the mean of its
  books.
- Click: put the key at the front of `recentBooks` (not in the trash),
  `handleCurrentCollectionKey(key)`, `handleCollectionDetailDialog(true)`.
- For the menu, `handleReadingBook` gets
  `collectionUtil.getCollectionAsBook(collection)`.
- Dropping books adds them: `collectionUtil.addBooksToCollection(...)`, `toast.success`
  "Added to collection" + `getMovedFromSuffix(names it returned)`, fetch books.

## Selection bar (`components/selectBook`)

In `.booklist-manage-container` while `manager.isSelectBook`. Works on
`manager.selectedBooks` (keys of books and collections); after an action that
finishes, the selection ends.

| Text | Does |
| --- | --- |
| "Cancel" | ends the selection |
| "Add to favorite" | each to `favoriteBooks`; `toast.success` "Add successful" |
| "Add to shelf" | `handleAddDialog(true)` |
| "Add to collection" | books only, `handleCollectionDialogBooks`, `handleAddCollectionDialog(true)`; none: `toast` "Nothing to add" |
| "Get covers" | `dialogs/coversDialog` with `libraryCoverJobs(keys)` (`utils/catalog/bookCovers`), fetch books after changes; without books: `toast` "Select some books first". The dialog itself deals with books that have a cover |
| "Delete" | `handleDeleteDialog(true)` |
| "More actions" | menu; left out while a collection is chosen |
| "Select all" / "Deselect all" | everything listed / nothing (selection mode stays) |

"More actions": "Export books" (`exportBooks`), "Export notes" and "Export
highlights" (CSV, Markdown, TXT, HTML, PDF, JSON), "Export dictionary history"
(CSV, JSON), "Delete pre-cache" (`BookUtil.deleteBook("cache-" + key, "zip")`
for each; `toast.success` "Deletion successful", or `toast` "Nothing to
delete"). Notes are those with text in `notes` other than `"annotation"`,
highlights those where it is empty; `getRecordsByBookKeys(keys, table)` with
the tables `notes` and `words`. Functions in `src/utils/file/export.ts` return
`"success"`, `"failed"` or something else for "cancelled" (say nothing).
Messages with `id: "exporting"`: "Export successful", "Failed to export".
Nothing there: `toast` "Nothing to export".

The tests find the menu as `role="menuitem"` entries with exactly these names,
the formats as entries of a submenu (or shown under their entry once that is
pressed). Pressing "More actions" opens it; so do Enter and arrow keys; Escape
and a click elsewhere close it, and Escape then doesn't end the selection.

## Trash (`containers/lists/deletedBookList`)

`/manager/trash`. Books and collections in `deletedBooks` (`manager.deletedBooks`),
in all three views, with title "Trash", the number of entries, a button "Delete
all books" (`handleDeleteDialog(true)` with no book chosen; the dialog knows it
from the mode) and the view buttons. Empty: `EmptyPage` in place. No search,
chips, slider, ticks or drags. Uses the same tiles.

## Notes and highlights (`containers/lists/noteList`, `cardList`)

`/manager/note` shows `reader.notes` with text, `/manager/highlight` those
without (`reader.highlights`); fetch notes on opening. The store sorts them. In
a search `manager.searchResults`.

`.note-list-container-parent` > `.note-list-header` (tags, then "Filter by book"
with a `select`, whose first entry is "Please select" and means all) and
`ul.card-list-container` (this one scrolls) with `li.card-list-item`. Two
columns, one on phones.

A card shows: when it was made (from the key, a time; local date and time), the
note (`NoteContent`), the marked text, "From" the book and chapter, and two
buttons:

- "Edit": `handleNoteKey(key)`, `handleShowPopupNote(true)`. For highlights
  too: that is how one is deleted or gets a note.
- "Show in the book": store the place, open the book. The place is the note's
  `cfi`, JSON; if it isn't, `{ cfi, chapterTitle: chapter }`. An old PDF place
  has `fingerprint` and `page` from 1: add `chapterDocIndex` (page − 1, as
  text) and `chapterHref` (`title` + that). `setObjectConfig(bookKey, place,
  "recordLocation")`, `handleReadingBook`, `redirectBook`. No such book:
  `toast` "Book not exists".

Start with 16 cards (24 in windows higher than 800px), more when the end comes
near. No notes at all: `EmptyPage`. Filters that match nothing: keep them, with
a line saying so ("Nothing matches these filters" would be a new key; look for
a fitting one first).

**`components/noteTag`** (default export). Props: `tag` (chosen ones), `handleTag(tags)`.
Also in `popups/popupNote`, which passes just these. All tags are the list
setting `noteTags`. Each is a `.tag-list-item` button with `aria-pressed`;
chosen ones also have `active-tag`. A click adds or removes it and calls
`handleTag`. `button.tag-list-item-new` (a plus; its name needs a key, look for a fitting
one) turns into the field
`#newTag`; Enter or leaving it adds the tag to the front, unless it is empty or
exists; Escape closes it. In the library only (a prop of your own), a chosen tag
has `button.delete-digest-button`: delete dialog with title "Delete this tag",
the tag, "This action will clear and remove this tag"; then
`ConfigUtil.deleteTagFromNotes(tag)`, take it out of `noteTags`, fetch notes. In
the library several tags mean notes with *any* of them, like
`ConfigUtil.getNoteWithTags`.

**`components/noteContent`** (default export). Props `content`, `type`,
`className`; outer class `note-content`. `normalizeNoteType(type)`
(`src/models/Note.ts`): `text` as text with its line breaks, `markdown` through
`marked`, `html` as it is, the last two always through `DOMPurify`. Links must
not leave the app's window (`initExternalLinkGuard` handles them). Headings,
lists, code, quotes, tables and pictures should fit a small card.

## Helpers

**`src/utils/reader/bookConfigCache.ts`**: read-only questions about settings
that every tile asks. Reading and parsing a whole table per tile is slow with
thousands of books: keep the parsed value as long as the stored text is the
same.

| Function | Gives |
| --- | --- |
| `getBookRecordLocation(key)` | the book's entry of `recordLocation`, or `null` |
| `isFavoriteKey(key)`, `isTopKey(key)` | is it in `favoriteBooks`, `topBooks` |
| `isCollectionFavorite(collection)` | itself, or any of its books, is a favorite |
| `getCollectionPercentageNumber(collection)` | mean of its books' `percentage` (0 to 1; missing or odd ones 0); 0 without books |
| `getCollectionPercentage(collection)` | the same as text; `""` without books |
| `getCollectionReadingStatus(collection)` | `finished` when all books are at 1 or more, `reading` when any is above 0, otherwise `unread`, also without books |

Used by `actionDialog`, `detailDialog`, `home/useHomeData.ts`, the store.
Damaged JSON counts as empty.

**`src/utils/reader/bookDrag.ts`**:

| Export | Does |
| --- | --- |
| `BOOK_DRAG_TYPE` | `"application/x-koodo-book"` (older windows may be open next to this one) |
| `setBookDragData(event, keys)` | the keys as a JSON list under that type; effect "copy" |
| `parseBookDragData(event)` | the keys; `[]` without data; text that isn't a JSON list is one key |
| `isBookDragEvent(event)` | does the drag have that type |
| `isExternalFileDragEvent(event)` | files, but not a book and not a picture out of a page (those also have `text/html` or `text/uri-list`) |
| `filterNonCollectionKeys(keys)` | without empty ones and collections |
| `getMovedFromSuffix(names)` | `" (Moved from collection: A, B)"`, or `""` |
| `addBooksToShelf(keys, shelf)`, `addBooksToFavorite(keys)`, `moveBooksToTrash(keys)` | change the settings; give how many were new |

A book made a favorite leaves the trash. A book put in the trash leaves
`favoriteBooks` and all collections (`removeBooksFromAllCollections`); a
collection only leaves `favoriteBooks`. `addCollectionDialog` uses two of these.

**`src/utils/hooks/useLatest.ts`**: `useLatest(value)`, a ref that always holds
the value of the last drawing, for callbacks that live longer. Used by
`addCollectionDialog`, `popupAssist`, `popupBox`, `aiSetting`, `fontSetting`.

**`src/constants/emptyList.tsx`**: `emptyList`, used by `containers/emptyPage`:
`{ mode, main, sub }` for `home`, `favorite`, `note`, `highlight`, `shelf` and
`trash`. Texts (keys in `en.json`): "Empty library" / "Click the import button
to add books"; "No favorite books"; "Empty note"; "Empty highlight"; "Empty
shelf"; "Empty recycle bin" / "The deleted books will show up here". The other
second lines describe clicking and hovering in the old app; write better ones
(new keys, all 41 files) and remove the old keys.

`src/pages/stats` draws `components/emptyCover` for books without a cover. Use
`BookCover` of `components/ui` there and in collections, and drop `emptyCover`,
`coverTheme.ts` and the picture `src/assets/images/cover.png` if nothing else
uses it.

## Look

**Stays as it is** (pictures, `look:` steps; 2px of difference are fine): the
three book views, page heading, chips, view buttons, slider, sidebar, header,
search field. By day and by night, wide, tablet and phone. Use the tokens of
`theme.css`, not fixed colours.

**New look**, because these still had Koodo's: collections, selection bar with
its menu, note and highlight cards, tags, the book filter, the trash's button.
Make them look like their neighbours:

- *Collections*: same sizes, places and lettering as a book in each view, so
  that rows line up. The grid of covers has the cover's size and corners; the
  number sits in a small dark pill at the bottom right; a layers icon marks the
  name. An empty one shows a quiet surface.
- *Selection bar*: one line at the heading's height so that the list doesn't
  jump: "{{count}} selected", then quiet text
  buttons with icons (`Button`), Delete in the danger colour, "Cancel" first.
  Where it doesn't fit (tablet, phone) it scrolls sideways; no text may be cut
  or overlap. The menu is a panel like the app's other menus.
- *Cards*: surface, 1px border and radius as other panels; the note in the
  reading font; the marked text as a quiet quotation with a bar in its own
  colour (`color` of the note; helpers in `src/constants/textColors.ts` or the
  reader); book and chapter small below; `IconButton`s for the two actions,
  always visible on touch.
- *Tags*: `Chip`s. *Filter*: a select like in the app's forms.

Everything works with the keyboard, has a visible focus, and is at least 40px
high for touch on phones.

**Class names others style**: `appShell.css`, `public/assets/styles/*.css`,
`src/utils/reader/themeUtil.ts` and `src/assets/styles/*.css` mention classes
of these parts. Their rules win or lose by weight, so check with the pictures.
Rules there for classes that no longer exist can go when they're in this
project's own files. `popupNote` uses `.book-manage-title`, `popupBox` and the
reader use `.drag-background`, and `collectionDetailDialog` styles
`.book-list-item` and `.book-selected-icon`: if their only rules were in a
deleted CSS file, move what they need next to them, written anew.

## Do differently from the old code

The steps named `fix: …` in `compat/ui/fixes.mjs` check these.

1. Opened by its address, the library showed only the first books, and errors
   came up, because the store's books are `null` until they're loaded.
2. "Select all" chose the whole library in Favorites and with a chip on, also
   books that weren't shown; "Delete" then took them all. It means what is
   listed now.
3. In a search it never changed to "Deselect all".
4. A shelf in the sidebar kept showing the search's results.
5. The search field kept its text after leaving the search.
6. The first favorite only showed after a restart.
7. "More actions" opened behind the header, out of sight: nothing in it could
   be used.
8. The menu of a book in the lower half hung out of the window. If
   `menuPosition.ts` guesses the height, measure it instead.
9. A library with a single book started on Books instead of Home.
10. The trash had ticks, but nothing to do with them and no way out.
11. Collections said "30.00%" or "0" instead of the progress that books show,
    and couldn't be opened with the keyboard.
12. After dragging files out of the window again, "Drop your books here"
    stayed until a click.
13. Languages: Filipino became Finnish; `zh`, `zh-Hans-…`, `zh-Hant-…`, `ko`
    and `sr` became English; Portuguese of Portugal became Brazilian. Compare
    whole codes, not beginnings. `fil` is `tl`.
14. The list view's letters were Arial: buttons don't inherit the font by
    themselves.
15. On phones the header hid the sync button (a rule in `appShell.css` that was
    meant for another one).
16. After Back or a link the sidebar marked the wrong page, and the list showed
    the wrong books. Page and mode follow
    the address.
17. Notes: choosing "Please select" again also showed notes of books in the
    trash; book and tag didn't work together; the filter was lost after an
    edit or a new tag, but still looked active; it stayed marked on
    Highlights; books with the same name could not be told apart; after a tag
    added with Enter, the next one added by clicking elsewhere was lost.

Also, without a test: "Unknown book" wasn't translated; a card whose key isn't
a time said "Invalid Date"; the search field had a second, unused mode for the
reader, and the delete button two unused ones: leave them out.

## Order of work

1. Helpers (`useLatest`, `bookConfigCache`, `bookDrag`, `emptyList`), with unit
   tests for the first two files that have something to calculate.
2. Router.
3. Tiles, collections, covers; then book list with its calculations, views,
   selection bar; then trash.
4. Notes, tags.
5. Search field, header, sidebar.
6. The frame.

The app has to work after each part. After each: `yarn typecheck`, `yarn test`,
and the comparison (`compat/README.md`). Look at your own screenshots next to
the pictures, by day and night, wide and on a phone. Commit each part.

At the end: every step passes in `compat/ui/run.mjs` and `compat/run.mjs`,
`yarn build` works, text keys nothing uses any more are removed from all files
in `src/assets/locales`, `docs/rewrite/phase-3/` (the pictures) is deleted, and
`docs/ROADMAP.md` ("Replacing Koodo's code") and `AGENTS.md` are up to date.
