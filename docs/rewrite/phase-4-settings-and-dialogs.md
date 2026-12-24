# Phase 4: settings and dialogs

What the settings window, the menus and the dialogs do and look like, written
down so that they can be written again without looking at the old code. It says
what has to happen, which names the rest of the app uses, and what is stored.
How to write it is up to whoever writes it.

`compat/ui/` holds the matching tests: `settings:`, `dialogs:` and
`look: settings` steps compare with results saved from the old code. Where this
text and those results differ, the results win, except for the points under "Do
differently from the old code"; the `fix:` steps for those fail until they are
done. Pictures are in `docs/rewrite/phase-4/`.

Two settings that did nothing get to work in the reader in this phase: the
shortcuts, and "No popup when selecting texts". See "In the reader".

## Rules for writing the new code

1. **Never open the old versions of these files**: not in the working tree,
   not in git history (`git show`, `git diff`, `git blame`, `git log -p`), not
   on GitHub (this fork or Koodo Reader's own repository), and not through
   tools that print them, such as `grep` over the whole of `src`. Exclude them
   when searching. Listing file names is fine.

   ```
   src/components/dialogs/actionDialog/*       src/components/dialogs/moreAction/*
   src/components/dialogs/markAction/*         src/components/dialogs/sortBookDialog/*
   src/components/dialogs/addDialog/*          src/components/dialogs/sortShelfDialog/*
   src/components/dialogs/addCollectionDialog/*
   src/components/dialogs/collectionDialog/*   src/components/dialogs/collectionDetailDialog/*
   src/components/dialogs/deleteDialog/*       src/components/dialogs/loadingDialog/*
   src/components/dialogs/localFileDialog/*    src/components/dialogs/settingDialog/*
   src/components/dialogs/metadataDialog/*
   src/components/dialogs/detailDialog/component.tsx
   src/components/dialogs/editDialog/component.tsx, editDialog.css
   src/containers/settings/**                  (but see 3)
   src/constants/settingList.tsx               src/constants/shortcutList.tsx
   src/constants/themeList.tsx                 src/utils/reader/shortcutUtil.ts
   ```

2. Delete an old file with `git rm` before writing its replacement, so it is
   never read to be overwritten. `tsc` then names whatever is still missing.
   Look at `git status` and `git diff --stat`, never at the diff of a deleted
   file.
3. This project's own work may be read: `src/components/dialogs/coversDialog`,
   `dialogs/detailDialog/detailDialog.css`, `dialogs/editDialog/applyFound.ts`,
   `src/containers/settings/syncSetting/syncSetting.css`,
   `src/components/ui`, `src/components/readerSettings/switchRow`,
   `src/components/{libraryTile,selectBook,collectionItem,bookCardItem}`,
   `src/pages/manager`, `src/pages/openReader`, `src/containers/{header,
   sidebar,lists,home,journal,discover,readingList}`, `src/engine`, `src/utils`
   (without the file above), `src/assets/styles/dialogShared.css`, `compat`,
   and `public/assets/styles/theme.css` lines 1 to 140 (the design tokens).
4. `src/store/useAppStore.ts` is Koodo's and gets its turn in phase 6. Read it
   for names and types, change it only where this text says so, and don't copy
   from it. Popups (`src/components/popups`) are phase 5.
5. If something can't be worked out from here, from the callers or from the
   tests, write the question down and ask. Don't look at the old file.
6. Class names, `id`s, placeholders and signatures in this text are used by
   other files or by the tests. Keep them, or change every user. All other
   names are free, and so is the way the files are split. The tests are not
   changed to make something pass; if one is wrong, ask.
7. No setting or record changes its form: older versions on other devices sync
   with this one.
8. Comments in plain English and only where they help. No new packages. Every
   visible text goes through `t()`/`Trans`; keys are the English texts in
   `src/assets/locales/en.json`. A key and what `en.json` shows for it can
   differ (the key "Setting" shows "Settings", "Sort by Date" shows "Date"):
   use the keys given here. A new key goes into all 41 files, translated.

## Words used here

- **Store**, **reader setting**, **list / object / map setting**,
  **collection**, **trash**: as in `phase-3-library.md`. In short:
  `useAppStore((s) => s.manager.books)`;
  `ConfigService.getReaderConfig(name)` / `setReaderConfig` (strings, mostly
  `"yes"`/`"no"`, unset is falsy); `getAllListConfig(name)`,
  `getObjectConfig(key, name, fallback)`, `getAllMapConfig(name)` and friends;
  `CollectionUtil`; keys in the list setting `deletedBooks`.
- **Done / problem**: `toast.success(t(…))` / `toast.error(t(…))` from
  `react-hot-toast`. **Note**: plain `toast(t(…))`.
- "Changed" stands for the done-message "Change successful".
- **Ask**: the prompts in `src/utils/ui/dialogs.ts` (`vexOpenAsync`,
  `vexPromptAsync`, `vexTextareaAsync`, `confirm…`). They stay as they are.

# The settings window

`components/dialogs/settingDialog`, default export, no props. Shown while
`manager.isSettingOpen`; `pages/manager` draws the backdrop, and a click on
that closes the window. `settings-*.jpg`, `phone-*.jpg`.

```
div.setting-dialog-container            role=dialog, aria-modal, labelled by the heading
  nav.setting-dialog-sidebar            "Setting" as an h2, then two groups with a small title
    button.setting-dialog-sidebar-item  icon and label; .active, aria-current=page
  section
    header: h2#setting-dialog-heading.setting-dialog-main-title, IconButton "Close"
    div.setting-dialog-info.setting-section--<mode>     this one scrolls
```

| Group | `manager.settingMode` and label key |
| --- | --- |
| "Preferences" | `general` "General", `reading` "Reading", `appearance` "Appearance", `shortcut` "Shortcuts", `data` "Data", `sync` "Sync and backup", `about` "About" |
| "Content and tools" | `ai` "AI service", `background` "Background", `font` "Font management", `chapter` "TXT parser", `text` "Text rules" |

- Choosing: `handleSettingMode(mode)`; the page starts at its top. An unknown
  mode shows General. Others open the window at a page of their own with
  `handleSettingMode` + `handleSetting(true)`.
- Closing (cross, Escape, backdrop): `handleSetting(false)`,
  `handleSettingMode("general")`.
- Escape leaves the window open when something else used the key
  (`defaultPrevented`) or a prompt (`.vex`) is open.
- On opening: `handleFetchAssistants()`, `handleFetchDataSourceList()`,
  `handleFetchDefaultSyncOption()`; focus goes into the window, and back to
  where it was on closing. Tab stays inside.
- Up to 767px wide (`is-narrow` on the container) it fills the window and
  shows the list first, with a cross and arrows at the right; choosing shows
  the page with "Back" and "Close" in its header. While the list shows alone,
  its title is the heading (`id`).

**Look.** 980 × 680px, or 48px less than the window (also less the title bar,
`--titlebar-h`, above and below), in the middle, `--radius-lg`, `--surface-1`,
`--shadow-pop`, above the backdrop (z-index 20). The list is 240px on
`--surface-2`, entries 38px high (48px on a phone), the open one
`--accent-soft` with `--accent`. Titles in `--font-display`: "Settings" 24px,
the page's `--fs-xl`. Pages keep 32px at both sides (16px on a phone). The
`look:` steps have the exact sizes. Use the icons of `components/ui/icon`; add
simple line icons of your own there if one is missing.

**Rows.** `.setting-dialog-new-title` is a row: the name at the left, a
control at the right, a thin line below, at least 52px high. Own code uses it
too (`SwitchRow` with `variant="setting"`). Under a row there can be an
explanation, `p.setting-option-subtitle`, small and `--text-muted`; none when
there is no text. Switches are always `SwitchRow` (`title`, `isEnabled`,
`onClick`), selects are 38px high with a rounded border. The small buttons are
real buttons that look like today's (`.change-location-button`, a rounded
outline). Buttons that add something ("Add new model" and so on) stay at the
bottom right of the window, over the page (`.setting-dialog-new-plugin`), with
enough room under the last row. Section titles inside a page ("Added AI
models") are bold.

**Forms** (AI, TXT parser, text rules) appear at the top of the page, which
scrolls there. Labels above fields, the main button filled, the others quiet.

Most pages only show, store and say "Changed". A list of settings (title,
explanation, name) with one component that draws the switches is enough for
General, Reading and Appearance.

## General

Switches; title key, explanation key, reader setting:

| | |
| --- | --- |
| "Disable trash bin" | "When deleting books, they will be deleted permanently instead of sending to trash bin" · `isDisableTrashBin` |
| "Hide books already added to the shelf" | "Hide books which have been added to the shelf, so they won't show up in home page" · `isHideShelfBook` |
| "Delete book from shelf also deleting book itself" | "When deleting book from shelf, the book will be deleted as well" · `isDeleteShelfBook` |
| "Ask before opening links in the browser" | "Show a message first when a link will open a window in your browser" · only with `isTauri()`; name and value from `ASK_BEFORE_LINKS`, `shouldAskBeforeLinks()` (`utils/desktop/externalLinks.ts`) |
| "Export books with original name" | `isExportOriginalName` |
| "Disable AI features" | `isDisableAI` |
| "Use file name as book title" | `isUseOriginalName` |

Then three rows with a select:

- "Language": all 41, each in its own name, in the order the test expects.
  `changeLanguage(code)` from `src/i18n` and the reader setting `lang`; without
  one `en`. No message.
- "Default search engine": `searchEngine`; without one `baidu` when
  `navigator.language` is `zh-CN`, otherwise `google`. No message.
- "Auto switch to shelf on startup": `startupShelf`; "Disabled" (`""`) or a
  shelf of the map setting `shelfList`. Changed.

## Reading

| | |
| --- | --- |
| "Turn on touch screen mode" | "Gesture and UI optimization for touch screen" · `isTouch` |
| "Prevent accidental trigger" | "Reader menu will not be triggered by hovering but clicking on the area" · `isPreventTrigger` |
| "Disable automatically scroll to the bottom of the AI chat" | `isManualScroll` |
| "Auto open last-read book" | "The book that you read from last time will be open automatically when launching" · `isOpenBook` |
| "No popup when selecting texts" | "Turn it on when you want Koodo to work with other third-party translation service, right clicking on the selected text will trigger popup again" · `isDisablePopup` |
| "Disable auto scroll to next or previous chapter" | "Disable auto scroll to next or previous chapter when reaching the end of the current chapter" · `isDisableAutoScroll` |
| "Overwrite the default link style in the book" | `isOverwriteLink` |
| "Overwrite the default text style in the book" | `isOverwriteText` |
| "Overwrite the default background style in the book" | `isOverwriteBackground` |

Several of these switches (and a few settings elsewhere) have no effect in the
app at present. They stay as they are: shown and stored. Don't connect or
remove them; that is a decision for later.

## Appearance

In this order:

1. Switches: "Don't use first page as PDF cover" `isDisablePDFCover`, "Don't
   crop book cover" `isDisableCrop`, "Show number of books in each shelf"
   `isShowShelfBookCount`, "Enable simulated book cover" ("Show a simulated
   spine and shadow on book covers to make them look like physical books")
   `isEnableBookSpine`.
2. "System font": a select with `FontUtil.getMergedFontOptions()`
   (`utils/file/fontUtil.ts`), read again on the window event
   `font-list-changed`. Reader setting `systemFont`; the option
   "Built-in font" stores `""`. Then `applyCustomSystemFont()`
   (`utils/reader/launchUtil.ts`). No message.
3. "Theme color": `.theme-setting-item` buttons, a dot and a name in that
   colour, the chosen one `active-theme-item`. Reader setting `themeColor`,
   without one `default`. Default (`default`, dot `rgba(75, 75, 75, 1)`), Blue
   `#0179CA`, Green `#008F91`, Red `#F16464`, Purple `#6867D1`, Orange
   `#F97316`, Pink `#EC4899`, Yellow `#EAB308`, Violet `#8B5CF6`, Sky
   `#0EA5E9`, Slate `#64748B`, then "Custom". Choosing one stores it and calls
   `reloadManager()` (`utils/storage/libraryData.ts`), which loads the app
   again. "Custom" is the chosen one for any other stored colour and opens or
   closes a picker below: `HexColorPicker` (`react-colorful`) and
   `input.color-input-box` (placeholder "#rrggbb / rgba(r,g,b,a)"), both on the
   colour in use or `#0179CA`. Enter in the field and leaving it turn what was
   typed into `#rrggbb` with `parseColorInput` (`utils/format.ts`), if it is a
   colour. "Confirm" stores and reloads.
4. "TTS highlight style" ("Customize the highlight style when listening to
   audiobooks") and "Search highlight style" ("Customize the highlight style
   when searching in books"). The same chooser twice, and once more in the text
   rules, so make it one component: `.tts-highlight-style-tab` for each of
   `AppConfig.HighlightStyleTypes` ("Aa" drawn in the style, and its label),
   and below `.tts-highlight-color-item`, one for each of
   `AppConfig.HighlightPresetColors[style]`. Choosing a style also takes its
   first colour. `new HighlightUtil(ConfigService)` has
   `getTtsHighlightValue()` → `{ styleType, color }`, `saveTtsHighlightValue`,
   `buildTtsHighlightPreviewStyle(style, colour)`, the same with `Search`, and
   `buildHighlightPreviewStyle` for the rules. A style that isn't chosen is
   previewed in its first colour. Give the colours a name for screen readers.
   No message.
5. "Appearance": `.skin-setting-item` buttons with a small icon, the chosen one
   `active-skin-item`: "Follow OS" `system`, "Light mode" `light`, "Night mode"
   `night`. Reader setting `appSkin`, without one `system`. Choosing also sets
   the reading colours: for night, or for system while the reader setting
   `isOSNight` is `"yes"`, `backgroundColor` `rgba(44,47,49,1)` and `textColor`
   `rgba(255,255,255,1)`; otherwise `rgba(255,255,255,1)` and `rgba(0,0,0,1)`.
   Then `reloadManager()`.
6. Only while `glassSupport()` isn't `"none"` (`utils/desktop/glass.ts`): the
   switch "Frosted glass window", `isGlassOn()`, `changeGlass(on)`, with "Your
   desktop shows softly through the sidebar and the library. Book pages stay
   solid.", and with `"slow"` also "On this version of Windows, moving the
   window can feel slower."
7. "Custom app style" ("Customize the appearance of the entire application with
   CSS"), `isCustomSystemCSS`. While on, a text area (placeholder: "Enter custom
   CSS here" inside `/* */`) with the reader setting `customSystemCSS`, stored
   when it is left. Both then call `applyCustomSystemCSS()` (`launchUtil`) and
   say Changed; the switch does neither while there is no CSS yet.

## Shortcuts

`utils/reader/shortcutUtil.ts` and the list of actions. The reader setting
`shortcutConfig` is JSON: `{ action: [{ keyCode, ctrl?, alt?, shift? }] }`,
where the last three are left out when they aren't pressed. An action missing
there, or an unreadable setting, has its default keys; an empty list means no
keys.

| Action | Default |
| --- | --- |
| `nextPage` | ↓ 40, → 39, Space 32, PageDown 34 |
| `prevPage` | ↑ 38, ← 37, PageUp 33 |
| `prevChapter`, `nextChapter` | Ctrl ←, Ctrl → |
| `toggleFullscreen` | F11 122 |
| `exitReader` | Esc 27 |
| `searchInBook` | Ctrl F |
| `openLeftPanel`, `openRightPanel` | F6 117, F7 118 |
| `createBookmark` | Ctrl Shift B |
| `openBookmarkList` | Ctrl Alt B |
| `openNoteList`, `openHighlightList`, `openToc` | Ctrl Alt N, H, T |
| `selectionNote`, `selectionHighlight`, `selectionSpeak`, `selectionSearch` | Ctrl Shift N, H, R, F |
| `bossKey`, `toggleFishMode` (not shown: the app no longer has them) | Tab 9, F12 123 |

Title and explanation keys, in the order they are shown:

| Action | Title | Explanation |
| --- | --- | --- |
| `nextPage` | "Next page" | "Go to the next page while reading" |
| `prevPage` | "Previous page" | "Go to the previous page while reading" |
| `prevChapter` | "Previous chapter" | "Go to the previous chapter while reading" |
| `nextChapter` | "Next chapter" | "Go to the next chapter while reading" |
| `toggleFullscreen` | "Toggle fullscreen" | "Enter or exit fullscreen mode" |
| `exitReader` | "Exit reader" | "Close the reader or exit fullscreen" |
| `searchInBook` | "Search in book" | "Open the in-book search panel" |
| `openLeftPanel` | "Open left reading panel" | "Open or close the left reading panel" |
| `openRightPanel` | "Open right reading panel" | "Open or close the right reading panel" |
| `createBookmark` | "Create bookmark" | "Add a bookmark at the current reading position" |
| `openBookmarkList` | "Toggle bookmark list" | "Open or close the bookmark list in the left reading panel" |
| `openNoteList` | "Toggle note list" | "Open or close the note list in the left reading panel" |
| `openHighlightList` | "Toggle highlight list" | "Open or close the highlight list in the left reading panel" |
| `openToc` | "Toggle table of contents" | "Open or close table of contents in the left reading panel" |
| `selectionNote` | "Take note on selection" | "Create a note for the selected text" |
| `selectionHighlight` | "Highlight selection" | "Highlight the selected text" |
| `selectionSpeak` | "Speak selection" | "Read the selected text aloud" |
| `selectionSearch` | "Search selection in book" | "Search the book using the selected text" |

The two that aren't shown stay in what is stored, for older versions, but take
no key away from others any more.

- `.shortcut-setting-row` for each, in the order of the second table: title,
  explanation, a button "Customize", and below the keys as `.shortcut-chip`
  with a `.shortcut-chip-remove` (a button named "Delete: <keys>").
- Keys are written "Ctrl + Alt + Shift + X": letters and digits as they are,
  arrows as ↑ ↓ ← →, F1…, "Space", "Esc", "PageUp", "PageDown", "Num 5" and so
  on; an unknown one `Key<code>`.
- "Customize" adds a chip that waits, a click on a chip makes that one wait:
  "Press shortcut keys...". The next key that isn't only Ctrl, Alt, Shift or
  the system key becomes the binding (`event.keyCode`; no other part of the app
  sees the key). Changed.
- The keys belong to another binding, of this or another action: problem
  "Shortcut conflict"; it keeps waiting.
- Escape stops waiting: a new chip goes, an old one stays as it was. So Escape
  can't be chosen here; "Reset" brings it back.
- Only one chip waits at a time. Nothing half-done is ever stored.
- Removing: stored, Changed. Last row: "Reset shortcuts to default" with
  "Reset": the default keys are stored, done "Reset successful".

## Data

**Notes and words sent to other services.** Switches; the setting is a reader
setting, the account the object setting `getObjectConfig(<account>,
"thirdpartyToken", {})`. Fields: name, label key, placeholder key.

- "Auto sync notes and highlights to Notion" · `isEnableNotionSync` · `notionSyncConfig`
  - `token` · "Notion Personal Access Token" · "Enter your Notion personal access token"
  - `databaseId` · "Notion Database ID" · "Enter the ID of the Notion database to sync to"
- "Auto sync notes and highlights to Yuque" · `isEnableYuqueSync` · `yuqueSyncConfig`
  - `token` · "Yuque Token" · "Enter your Yuque personal access token"
  - `namespace` · "Yuque Namespace" · "Enter namespace, e.g. username/repo-slug"
- "Auto sync notes and highlights to Readwise" · `isEnableReadwiseSync` · `readwiseSyncConfig`
  - `accessToken` · "Readwise Access Token" · "Enter your Readwise access token"
- "Auto sync notes and highlights to SiYuan" · `isEnableSiYuanSync` · `siyuanSyncConfig`
  Explanation: "Please enable network serving in SiYuan - Settings - About, and make sure SiYuan is running when syncing"
  - `serverUrl` · "SiYuan Server URL" · "e.g. http://127.0.0.1:6806"
  - `token` · "SiYuan API Token" · "Enter your SiYuan API token"
- "Auto sync new words to Eudic" · `isEnableEudicSync` · `eudicSyncConfig`
  Explanation: "When you look up a word, it will be automatically synced to your Eudic study list"
  - `accessToken` · "Eudic Access Token" · "Enter your Eudic NIS access token"
  - `categoryName` · "Eudic Study List Name" · "Enter the study list name"
  - `language` · "Eudic Language" · "Language code, e.g. en / fr / de / es"
- "Auto sync new words to AnkiConnect" · `isEnableAnkiSync` · `ankiSyncConfig`
  Explanation: "When you look up a word, it will be automatically added to an Anki deck via AnkiConnect (must be running locally)"
  - `host` · "Host" · "e.g. 127.0.0.1"
  - `port` · "Port" · "e.g. 8765"
  - `apiKey` · "Key" · "Api key"
  - `deckName` · "Deck Name" · "e.g. Vocabulary"
- "Auto sync new words to MaiMemo" · `isEnableMaiMemoSync` · `maimemoSyncConfig`
  Explanation: "When you look up a word, it will be automatically synced to your MaiMemo notepad"
  - `accessToken` · "MaiMemo Access Token" · "Enter your MaiMemo access token"
  - `notepadName` · "MaiMemo Notepad Name" · "Enter the notepad name"

- Turning on asks for the account: `vexOpenAsync(values, "", labels)` with, per
  field, what is stored, or else its placeholder in square brackets (the prompt
  shows that as a hint and gives back ""). Cancelled: nothing. A field empty or
  only blanks: problem "Please fill in all fields", stays off. Otherwise store
  the account and `"yes"`; Changed.
- Turning off stores `"no"` and keeps the account; Changed.

**Rows below**, in this order:

- While the library is in a folder: "Switch Library" with "Select", the
  explanation "Switch between multiple libraries without affecting the original
  library.", and the folder's name (`getStorageLocation()` of `libraryData.ts`
  at first, then `LocalFileManager.getPermissionStatus()` → `directoryName`).
  Select: `LocalFileManager.requestDirectoryAccess()`; with a folder
  `ConfigService.setItem("isUseLocal", "yes")`, done "Local folder access
  granted successfully", fetch books, 2 s later `/manager/home`. Without one:
  problem "Failed to get folder access permission". An error: problem "Error
  occurred while selecting folder" (and the details to the console).
- "Export all books", "Export": `exportBooks(all books)`.
- "Export all notes", "Export all highlights", "Export all dictionary history":
  each a select that starts with "Select format" and goes back to it at once.
  Formats CSV, Markdown, TXT, HTML, PDF, JSON (`csv md txt html pdf json`); for
  the history CSV and JSON. `exportNotes(notes, books, format)`,
  `exportHighlights`, `exportDictionaryHistory(words, books, format)` from
  `utils/file/export.ts`. Notes are records of `notes` whose `notes` isn't
  empty (and isn't `"annotation"`), highlights those where it is `""`.
  Nothing there: note "Nothing to export". They return `"success"` (done
  "Export successful"), `"failed"` (problem "Failed to export") or `"cancel"`
  (nothing); both messages with the toast id `exporting`.
- "Import notes, highlights and dictionary history", "Select", explanation
  "Select previously exported CSV or JSON files to import notes, highlights and
  dictionary history back to the library": `importNotesData()`
  (`utils/file/import.ts`), which shows its own problems. `"cancel"` and
  `"failed"`: nothing more. Otherwise done "Imported {{imported}} records,
  skipped {{skipped}} existing records", fetch books.
- "Clear all data", "Clear": ask "Please type 'CLEAR' to confirm"
  (`vexPromptAsync`). `CLEAR`: `clearAllData()`, done "Clear successful", 300ms
  later `reloadManager()`. Other text: the question again as a problem.
  Cancelled: nothing.

## Sync and backup

`settings-sync.jpg`. Everything it calls is in `src/utils/sync`
(`syncConfig.ts`, `webdav.ts`, `syncEngine.ts`, `appSync.ts`),
`utils/file/backup.ts` and `restore.ts`; the styles in `syncSetting.css` stay.

- "Sync between devices" (`.sync-heading`; `.sync-pill` "On" when set up) and
  the text under it (`en.json`: "Keeps reading progress, notes, …").
- Set up (`isSyncConfigured`): a `.sync-card` with the address, then user ·
  folder · "This device": name, and a status line (`role=status`): "Not synced
  yet", "Last synced: time", or in `.is-error` "Last sync failed (time):
  message"; the button "Sync now" (while running "Syncing…"). The switch "Sync
  automatically when the app opens and after reading" (`autoSync`,
  `updateSyncSettings`) and a field "Device name".
- A `details.sync-account`, open when not set up: "Connect a WebDAV storage" /
  "Change account". Fields "WebDAV address" (placeholder
  `https://example.com/dav`), "Username", "Password", "Folder" (`ebuck-reader`,
  from `DEFAULT_FOLDER`); blanks around them and slashes around the folder are
  dropped, an empty folder is the default. Buttons "Test connection" and
  "Connect and sync" (set up: "Save and sync"), off until address, name and
  password are filled in and while busy. The note about using the same account
  on every device, and `.sync-providers` "Where to get WebDAV storage" with
  Koofr, InfiniCLOUD, Nextcloud and NAS; keys in `en.json`.
- Testing: `new WebDavClient(account).test()`; done "Connected to the server",
  or the error's text (through `t`) as a problem.
- Connecting: test first. If address, user or folder differ from before:
  `resetSyncState()`. `saveSyncSettings({...old, account, folder, lastStatus:
  undefined})`, then sync.
- Syncing: `syncNow()`; done "Sync finished" with " · Received n" and " · Sent
  n" when not 0; errors as above.
- "Stop syncing on this device", "Turn off": `clearSyncAccount()`,
  `resetSyncState()`, the password field empty, done "Sync turned off on this
  device".
- The page follows changes from elsewhere: `onSyncSettingsChange`.
- "Backup": "Back up to a file" / "Back up" → `backup()`; "Restore from a
  backup file" / "Restore" → `restore()`. Then `toast.dismiss("backup")`;
  `"cancel"` nothing; `"success"` done "Execute successful"; otherwise problem
  "Backup failed" / "Restore failed". After restoring fetch books, and 1.5 s
  later `/manager/home`.

## About

"Current version" with the version of `package.json`; under it "ebuck readeer is
based on Koodo Reader and, like it, is free software under the GNU AGPL 3.0
licence." Rows with "Visit" (`openExternalUrl` of `utils/desktop/links.ts`):
"Source code" (`SOURCE_URL` of `constants/brand.ts`), "Koodo Reader (original
project)" (`https://github.com/koodo-reader/koodo-reader`) and "Licence"
(`SOURCE_URL` + `/blob/HEAD/LICENSE`). This credit must stay.

## AI service

Models are in the object setting `aiModelConfig`: `{ [key]: { key, displayName,
config: { endpoint, modelName, modelId, apiKey, providerId, providerName,
isCustomAIRequestParams, customAIRequestParams } } }`. `key` is the time in ms
as text when it was added; `displayName` is the `modelName`. Old entries can
hold `config` as JSON text.

**Page**: the form when open; "Added AI models" with a row each: name,
(provider) and "Edit", "Delete"; none: "No AI models added yet". "Model
assignment": the row "AI assistance model" with a small button "Edit prompt" and
a select ("Please select" or a model): reader setting `aiAssistanceModel`,
Changed. "Add new model" at the bottom while the form is closed.
`handleFetchAssistants()` after every change of models or assignment.

**Edit prompt**: `vexTextareaAsync(t("Edit prompt"), text)` with the reader
setting `aiAssistancePrompt` or `AppConfig.DefaultPrompts.aiAssistance`; not
cancelled: store, Changed.

**Form**:

1. "Provider": a select, "Please select" and `AppConfig.AiProviderList`
   (`id`, `name`, `defaultEndpoint`, `modelsEndpoint`, `authType`). Changing it
   sets the endpoint to the provider's and empties model, name and id.
2. "API Key" (`#ai-api-key-box`, a password field, "Enter your API Key"), once
   a provider is chosen.
3. "Fetch models" for all but `custom`, where there is a `modelsEndpoint`:
   `aiRequest(address, "GET", headers)` (`utils/request/common.ts`). The key
   goes into `Authorization: Bearer …`, or with `authType` `x-api-key` into
   `x-api-key` with `anthropic-version: 2023-06-01`. Without a key: problem
   "Please enter API Key first", except for the providers on the user's own
   machine (`ollama`, `lmstudio`, `vllm`). The list is in `data`, `models` or
   `results`, or is the answer itself; an entry's id is `id`, `model` or
   `name`. Sorted by name. Done "Fetched models" + ": n". None: problems "No
   models found" and "You can add models manually by selecting the custom
   model". Failed: problem "Failed to fetch model list" + ": " + why. The button
   says "Loading..." meanwhile.
4. "Select model" ("Please select a model" and the fetched ones); choosing
   fills name and id.
5. Once a model is chosen, or at once for `custom` and when editing: "Endpoint"
   (`#ai-endpoint-box`, "https://api.example.com/v1"), "Model name"
   (`#ai-model-name-box`, "Display name of the model"), "Model ID"
   (`#ai-model-id-box`, "e.g. gpt-4o, claude-sonnet-4-20250514"), and the switch
   "Custom AI request parameters". On, it shows a text area ("Enter custom
   request parameters in JSON format") and "When enabled, this model uses these
   parameters instead of the built-in ones used to disable thinking". Empty, it
   is filled with `getDefaultAIRequestParams(provider)` when switched on, and
   when the provider changes.
6. Buttons "Add" (editing: "Save"), "Cancel", "Test" ("Testing...").

Endpoint, name, id or key missing: problem "Please fill in all required
fields" (the key: see "Do differently"). Own parameters must be JSON: "Invalid
JSON format", and an object: "Request parameters must be a JSON object".

*Test*: `aiRequest(endpoint + "/chat/completions", "POST", headers, body)`, one
slash between; body `{ model, messages: [{ role: "user", content: "Hi, just
testing. Reply with OK." }] }` and nothing else (some models refuse more). Done
"Test successful" + ": " + the answer (`choices[0].message.content`, or the
first 100 characters of the whole). Problem "Test failed" + ": HTTP 401: " + the
first 200 characters, or the error.

*Add / Save*: done "Addition successful" / "Update successful"; after adding
also a note for 5 s: "Click Model assignment below the model list; complete the
assignment before using the model". The form closes. `providerName` is the
provider's name.

*Delete*: done "Deletion successful"; if it was the assigned one,
`aiAssistanceModel` becomes `""`.

## Background

`BackgroundUtil` (`utils/file/backgroundUtil.ts`) does the storing. Pictures as
tiles (`.background-setting-item`, the used ones marked) or "No background
images added yet" ("Loading..." before). A tile has the picture, a badge "App",
"Reader" or "App · Reader" when used, and a button to delete it, named "Delete:
<name>".

- "Import local image": a hidden `input[type=file][accept="image/*"]`. Id: the
  time in ms as text. `convertDataUrl(dataUrl).extension`,
  `analyzeImageColors(dataUrl)` → `{ backgroundColor, textColor }`, `saveImage`,
  `saveImageMeta(id, { name, extension, backgroundColor, textColor })`,
  `addImageId`. Done "Import successful", problem "Import failed".
- A click shows it large over everything, with "Set as app background" / "Clear
  app background" and "Set as book background" / "Clear book background". A
  "Close" button, a click beside it and Escape close it (only it).
- App: reader setting `appBackgroundImage` (id or `""`), then
  `applyAppBackgroundImage()` (`launchUtil`). Changed.
- Book: `readerBackgroundImage`, and its two colours into the reader settings
  `textColor` and `backgroundColor`; store `handleReaderBackgroundImage(id)`.
  Clearing sets all three to `""`. Changed. Pictures of earlier versions have
  no real colours (`BackgroundUtil.lacksColors(meta)`): analyse those when they
  are chosen and store the result, unless the picture was deleted meanwhile.
- Deleting: picture, its data and its id; if it was in use, clear that setting
  (the reading colours stay) and apply. Done "Deletion successful", problem
  "Deletion failed".

## Font management

The same page for fonts, with `FontUtil`. Tiles `.font-setting-item`: name, type,
badge, delete button ("Delete: <name>"); "No fonts added yet".

- "Import local font": `input[type=file][accept=".ttf,.otf,.woff"]`. Other
  endings: problem "Only ttf, otf, woff files are supported"
  (`getFontExtension`, `isValidFontExtension`); its key
  (`normalizeFontName(file.name)`) is taken: "Font already exists"; not
  `isValidFont(buffer)`: "Invalid or corrupted font file". `saveFont(key,
  buffer, ending)`, `saveFontMeta(key, { label, value: key, type: ending })`
  with the file name without ending as the label, `addFontId(key)`,
  `notifyFontListChanged()`. Done "Font added successfully", problem "Import
  failed".
- A click shows a sample (`getFontUrl(key)`, a `@font-face`): "Aa 字体 123",
  "The quick brown fox jumps over the lazy dog. 天地玄黄，宇宙洪荒。" and the
  name, with "Set as app font" / "Clear app font" and "Set as book font" /
  "Clear book font". Closing as for pictures. Release `blob:` addresses when
  the page goes.
- App: reader setting `systemFont` (key or `""`), `applyCustomSystemFont()`.
  Book: `fontFamily`, then the store's `book.renderBookFunc` if there is one.
  Both: `notifyFontListChanged()`, Changed.
- Deleting: `deleteFont`, `deleteFontMeta`, `removeFontId`,
  `clearFontReferences`, `notifyFontListChanged()`. Messages as for pictures.
- The page follows `font-list-changed`.

## TXT parser

"Built-in parsers": `AppConfig.ContentRegxConfig` (`label`, `subtitle`,
`regex`), the expression small below, cut at the row's end. "Custom parsers":
names in the list setting `txtParserList`, `{ label, value, regex }` in the
object setting `txtParsers` under the name (`value` is the name too); "Edit" and
"Delete"; "No custom parsers added". "Add TXT parser" opens the form: "Parser
name" ("Please enter parser name"), "Parser regex" (placeholder key `Regex
example: ^(Chapter|Part|Book|CHAPTER|PART|BOOK)\b.*$`), "Add" / "Save",
"Cancel".

Blanks around both are dropped. Problems: "Please enter parser name", "Please
enter parser regex", "Parser name already exists". A new name while editing
replaces the old entry in both settings. Done "Addition successful",
"Modification successful", "Deletion successful".

## Text rules

Ids in the list setting `textRuleList`, rules in the object setting `textRules`:
`{ id, type, pattern, matchType, scope }`, `type` `replace`, `delete` or
`highlight`, `matchType` `plain` or `regex`, `scope` `all` or `book`. Only where
they belong: `replacement`; `highlightStyle` and `highlightColor`; `bookKey` and
`bookName`. `id` is the time in ms as text.

Three groups with "No … rules added" when empty: "Replacement rules", "Deletion
rules", "Highlight rules". A rule: pattern, "(Plain text)" or "(Regular
expression)", "Edit", "Delete"; small below "Replacement: …" or a sample "Aa"
with "Highlight style: …", then "Scope: " and "All books" or the book's name.
At the bottom "Add replacement rule", "Add deletion rule", "Add highlight rule";
each opens the form for its type.

Form: "Match type" ("Plain text" first), "Match pattern" ("Please enter match
pattern"), for replacing "Replacement" ("Please enter replacement"), for
highlights the chooser "Highlight style" (starts at `background`, `#F3C9C9`),
"Scope": "All books" and every book (`manager.books`, names from
`BookUtil.getBookNamesMapByKeys(keys)`). "Add" / "Save", "Cancel".

Problems, checked in this order: "Please enter match pattern", "Please enter
replacement" (both without blanks around), "Please select a book", "Invalid
regex pattern". Messages as for the parsers.

# The "…" menu of a book

`components/dialogs/actionDialog`, default export, props `left` and `top`.
`libraryTile/tileMenu.tsx` (this project's own) draws it, keeps it in the
window, and closes it on Escape, on scrolling and on a press outside. It
measures `.action-dialog-container`. It is about `book.currentBook`, which can
be a collection. `handleActionDialog(false)` closes. `menu.jpg`.

It is a real menu (`role=menu`, `menuitem`). Every item, submenu items too,
closes it when done.

| Item | What it does |
| --- | --- |
| "Add to favorite" / "Remove from favorite" | list setting `favoriteBooks`; `isFavoriteKey(key)`, `isCollectionFavorite(collection)` (`utils/reader/bookConfigCache.ts`). Done "Addition successful" / "Cancellation successful". Removing a collection also removes its books. On `favorite`, when none is left: `/manager/empty` |
| "Add to shelf" | `handleAddDialog(true)` |
| "Add to collection" (books) | `handleAddCollectionDialog(true)` |
| "Multiple selection" | `handleSelectBook(true)`, `handleSelectedBooks([key])` |
| "Pin to top" / "Unpin from top" | list setting `topBooks`; messages as above |
| "Delete" / "Delete collection" | `handleDeleteDialog(true)` |
| "Edit" | `handleEditDialog(true)`; collection: `handleCollectionDialogKey(key)`, `handleCollectionDialog(true)` |
| "Mark as" ▸ | "Mark as finished": object setting `recordLocation` keeps what it has and gets `percentage: "1"`. "Mark as unread": the entry goes. For a collection: each of its books. `handleRefreshBookCover(key)`; done "Modification successful" |
| "Details" | `handleDetailDialog(true)`; collection: `handleCurrentCollectionKey(key)`, `handleCollectionDetailDialog(true)` |
| "Dissolve collection" (collections) | `handleDissolveDialog(true)`, if it still exists |
| "More actions" ▸ (books) | below |

Before opening a dialog: `handleReadingBook(book)`. After a change of settings:
fetch books.

**More actions**: "Export books" (`BookUtil.fetchBook(key, format)`,
`saveFile(new Blob([data]), getBookName(book))`, from `utils/file/saveFile.ts`
and `export.ts`); "Export cover" (`CoverUtil.isCoverExist`, `getCover`, fetched
as a blob, saved as `<name>.<kind of picture, or jpg>`; none: note "Nothing to
export"); "Export notes" ▸, "Export highlights" ▸, "Export dictionary history" ▸
with the formats of Settings → Data, for this book
(`DatabaseService.getRecordsByBookKey(key, "notes" | "words")`), same messages;
"Delete pre-cache" (`BookUtil.deleteBook("cache-" + key, "zip")`, done
"Deletion successful"). `saveFile` returns `"success"` or `"cancel"`, and throws.

**In the trash** (`sidebar.mode` is `trash`) only "Restore" (out of
`deletedBooks`, done "Restore successful", fetch books) and "Delete"
(`handleDeleteDialog(true, false)`).

**Submenus** open beside their item: on hover, on a press, with Enter, Space or
the right arrow; they stay open while the pointer crosses to them, also at a
slant, and close with the left arrow. One at a time on each level. At the
window's right edge they open to the left; where there is no room on either
side (phones) over the menu. Never outside the window (`menuPosition.ts`).
Escape closes everything (`tileMenu`).

**Keyboard**: the menu takes the focus on its first item; up and down go round,
Home and End, Enter and Space choose; focus goes back when it closes. Submenus
are `[role=menu]` too, in a `.action-dialog-container` inside what `tileMenu`
draws (a press there is not "outside"), and take the focus when opened with a
key.

**Look**: like the menu "More" of the selection bar
(`components/selectBook/moreMenu.tsx`, this project's own): the app's icons and
tokens, 200px or wider when a text needs it, a small arrow for submenus.

# Sort menu

`components/dialogs/sortBookDialog`, while `manager.isSortDisplay`, under the
header's sort button (`sort.jpg`; `.sort-dialog-container`, styles in
`header.css` may place it). On `note` and `highlight` it sorts notes.

| | `sort` |
| --- | --- |
| books | 1 "Recently read", 2 "Book name", 3 "Sort by Date", 4 "Reading duration", 5 "Author name", 6 "Reading progress", 7 "File size" |
| notes | 1 "Sort by Date", 2 "Reading progress" |

Below a line `order`: 1 "Ascend", 2 "Descend". The chosen ones are ticked and
have `is-on`. Reader settings `bookSortCode`, `noteSortCode`: JSON `{ sort,
order }`. Store: `manager.bookSortCode`, `handleBookSortCode`, fetch books; the
same for notes. Give the store a new object, never a changed old one. It stays
open while choosing; it closes when the pointer leaves it, on Escape and on a
press outside. The header's button toggles it.

# Dialogs

All use `Modal` of `components/ui` (title, `footer`, `onClose`, `size`, `role`),
`Button`, `.ui-form`, `.ui-field`, as `coversDialog` does. The main button is
the last one. Enter in a text field confirms, unless text is being composed
(`isComposing`). `pages/manager/dialogs.tsx` draws each while its flag is on;
"closes" means switching that flag off.

## Delete (`deleteDialog`)

`role="alertdialog"`, "Cancel" and a red "Delete" (`ui-button--danger`).

**With props** it asks for others (dissolving, shelves, tags): `title`, `name`,
`description`, `confirmText` ("Delete"), `successText` ("Deletion successful"),
`handleClose`, `handleConfirm`. Confirming calls close, then confirm, then the
done-message.

**Without props** it deletes the selected books (`manager.isSelectBook`,
`selectedBooks`) or `book.currentBook`:

| Where | Title | Text | What happens |
| --- | --- | --- | --- |
| `trash`, `book.isDeleteAllBooksInTrash` | "Delete all books" | "This action will remove all the books in recycle bin,together with their notes, bookmarks and digests" | all of the trash is gone for good |
| `trash` | "Delete this book" | "This action will permanently delete this book, together with its notes, bookmarks and digests" | it is gone for good |
| `shelf`, `isDeleteShelfBook` not `"yes"` | "Delete from shelf" | "This action won't delete the original book" | off the open shelf (`sidebar.shelfTitle`); a collection with its books |
| elsewhere | "Delete collection" (one collection), "Delete these books" (selection), "Delete this book" | collection: "This action will remove this collection, and the books inside will be moved to the recycle bin"; otherwise "This action will move this book and its the notes, bookmarks and highlights of this book to the recycle bin" | into the trash |
| elsewhere, `isDisableTrashBin` | the same | collection: "This action will remove this collection, and permanently delete the books inside, together with their notes, bookmarks and digests"; otherwise "This action will permanently delete the selected books, together with their notes, bookmarks and digests" | gone for good |

Above the text the book's name, or for a selection `<Trans i18nKey="Total
books" count={n}>`; nothing for the whole trash.

- *Into the trash*: `setListConfig(key, "deletedBooks")`, out of
  `favoriteBooks`, `collectionUtil.removeBooksFromAllCollections(keys)`. A
  collection: `removeCollectionToTrash(key)` (`libraryData.ts`).
- *Gone for good*: the record in `books` first, then every trace, so that a
  failure leaves nothing that points to a missing book: lists `favoriteBooks`,
  `deletedBooks`, `recentBooks`, `topBooks`; `deleteFromAllMapConfig(key,
  "shelfList")`; objects `recordLocation`, `pdfCrop`, `readingTime`; collections;
  then the file (`BookUtil.deleteBook(key, format)`), the cover
  (`CoverUtil.deleteCover(key)`), the cache (`deleteBook("cache-" + key,
  "zip")`), where a failure only goes to the console; then `bookmarks` and
  `notes` (`DatabaseService.deleteRecordsByBookKey`). A key that is a
  collection: dissolve it. The format is the record's, in lower case, or
  `epub`. One book that fails must not stop the others.
- For good shows "Deleting..." (`toast.loading`), and afterwards fetches books,
  bookmarks and notes. All these messages share the id `delete-books`.
- After the last book `/manager/empty` (the list looks after itself elsewhere).
- Afterwards the selection ends (`handleSelectBook(false)`,
  `handleSelectedBooks([])`), a search ends (`handleSearch(false)`), books are
  fetched, it closes; done "Deletion successful". Something couldn't be deleted:
  a problem instead, "Deletion failed".

## Add to shelf (`addDialog`)

"Shelf": a select with "New shelf" first, then `sortedShelfList`, then other
shelves of `shelfList`. "Shelf name" while "New shelf" is chosen (focused). On
`shelf` first "Action": "Copy to" / "Move to" (values `copy`, `move`); moving
takes it off the open shelf, a collection with its books. For the selection or
the current book.

Notes: "Shelf Title is Empty", "Duplicate shelf" (a new one that exists),
"Duplicate book" (one book, already there). A new shelf:
`setListConfig(name, "sortedShelfList")`. Adding: `setMapConfig(shelf, key,
"shelfList")`. Then the selection ends, it closes, done "Addition successful",
fetch books.

## Add to collection (`addCollectionDialog`)

Books: `collection.collectionDialogBooks` if there are any (books dropped on each
other; emptied with `handleCollectionDialogBooks([])` when the dialog goes), or
the selection if the current book is in it, or the current book. Never
collections (`filterNonCollectionKeys` of `utils/reader/bookDrag.ts`) or books in
the trash (`collectionUtil.isDeletedKey`).

"Collection": "New collection", then `collectionUtil.getCollectionList()` (value:
the key). "Collection name" for a new one, at most 100 characters. Notes:
"Collection name is required", "Collection name already exists"
(`isCollectionNameExists`), "Duplicate book" (all of them are in it already).
`createCollection(name, [])`, `addBooksToCollection(key, books)` → `{ added,
movedFrom }`; done "Addition successful" + `getMovedFromSuffix(movedFrom)`
(`bookDrag.ts`). Don't make an empty collection when there is nothing to add.
The selection ends, it closes, books are fetched.

## Collections

- **Edit** (`collectionDialog`, `collection.collectionDialogKey`): "Edit
  collection", its name; the notes above; `updateCollection(key, name)`, done
  "Edition successful", fetch books. Closing also sets
  `handleCollectionDialogKey("")`.
- **Its books** (`collectionDetailDialog`, `collection.currentCollectionKey`):
  the name as title, `size="lg"`, newest first, `BookCardItem` with `{ book,
  cardScale: 1, isSelected: false }`, and a small button on each: tip "Remove
  from collection", name "Remove from collection: <book>".
  `removeBooksFromCollection(key, [book])`, done "Removal successful", fetch
  books. None: "No books in this collection". `series.jpg`.

## Manage shelves (`sortShelfDialog`)

`shelves.jpg`. "Manage shelves", "Drag a shelf to move it.", the shelves in the
sidebar's order, `.shelf-list__row` with a grip `.shelf-list__grip`, the name,
and `IconButton`s named "Rename: <name>" and "Delete: <name>". None: "No shelves
yet".

- Moving: `ReactSortable` (`react-sortablejs`); the new order goes into
  `sortedShelfList` when it is let go. With the keyboard: arrow up and down on
  the grip (then a button).
- Renaming in the row: a field with "Cancel" and "Save". The characters `[ ] {
  } " , : / \ | < > * ?` are dropped as they are typed. Unchanged: closes the
  field. Notes "Shelf Title is Empty", "Duplicate shelf". The place and the books
  stay (`setOneMapConfig(name, books, "shelfList")`, `deleteMapConfig(old,
  "shelfList")`, `sortedShelfList`); an open shelf is still open
  (`handleShelf(new)`); `startupShelf` follows. Done "Renamed successfully".
- Deleting asks with `deleteDialog`: "Delete this shelf", "The books on it stay
  in your library." Out of both settings; `handleShelf("")` if it was open.

## Details (`detailDialog`)

`details.jpg`; `detailDialog.css` (this project's own) stays and names the
parts: `.detail-dialog-backdrop` > `.detail-dialog` (`role=dialog`, labelled by
its `h2`) > `.detail-dialog__scroll`. Keep the width.

- `IconButton` "Close"; Escape and a press on the backdrop close.
- Cover (`BookCover`, 168px), format, name, author or "Unknown author";
  `ProgressBar` ("Reading progress", with the value) when more than 0% and less
  than 100% (rounded) of `getBookRecordLocation(key).percentage`.
- "Continue reading" while in progress, otherwise "Start reading": close,
  `handleReadingBook`, `BookUtil.redirectBook(book)`. "Add to favorite" / "In
  favorites" (`aria-pressed`, `.detail-dialog__fav.is-on`): messages as in the
  menu; fetch books.
- Four numbers (`dl.detail-dialog__stats`, `.detail-dialog__stat`): "Progress"
  ("New", 40%, "Finished"); "Time read" (`ReadingTimeUtil`: `new
  ReadingTimeUtil(ConfigService, { registerUnloadHandler: () => () => {}
  }).getBookTotals()[key]` seconds, `ReadingTimeUtil.formatDuration`; "–" under
  a minute); "Notes" (records of `notes` with text) and "Highlights" (the
  others).
- "Description": `sanitizeUnsafeHtml` (`utils/ui/sanitize.ts`), then
  `html-react-parser`; more than 360 characters: "Show more" / "Show less"
  (`aria-expanded`); none: "No description".
- "Shelves", when it is on any: `.ui-chip` buttons with a shelf icon; they open
  that shelf (`handleShelf`, `handleMode("shelf")`, `/manager/shelf` with the
  state `{ shelf }`).
- "Details": "Format", "File size" (MB with two decimals above 1 MB, otherwise
  KB), "Publisher", "Published date", "Language", "Added on" (`formatTimestamp`
  of the key), "Modified date", "Rights"; then wide "Identifier", "ISBN",
  "Subject", "Layout". Only those that have a value; dates through
  `formatDateToDay`. A "Copy" button at Identifier and ISBN
  (`copy-text-to-clipboard`), note "Copying successful".

## Edit book (`editDialog`)

`edit.jpg`. A press beside it doesn't close it. Fields (`name=`) and labels:
`name` "Book name", `author` "Author", `publisher` "Publisher", `description`
"Description" (text area), `published` "Published date", `isbn` "ISBN",
`language` "Language", `subject` "Subject", `modified` "Modified date",
`identifier` "Identifier", `rights` "Rights", `layout` "Layout"; the two dates
start through `formatDateToDay`.

- The cover (`BookCover`, 112px) with "Change cover" (hidden
  `input[type=file][accept="image/*"]`, `CoverUtil.blobToBase64(file)`); shown
  at once, stored on saving.
- "Get metadata" in the title bar (`headerAction`) opens the dialog below. What
  it finds goes into the fields with `applyFound(values, found)`
  (`applyFound.ts`), its cover is shown.
- "Save" (off while saving): a cover from the internet is first loaded with
  `downloadCover(address)` (`utils/catalog/bookCovers.ts`); that fails: problem
  "Couldn't download the cover. The rest was saved." Then the fields go into the
  book: with a new cover `saveBookCover(book, dataUrl)` and
  `handleRefreshBookCover(key)`, otherwise `DatabaseService.updateRecord(book,
  "books")`. Close, fetch books, done "Edition successful". Cancelling leaves
  the book in the store as it was.

**Find details online** (`metadataDialog`): "Get metadata". A search form
("Book name", "Author", "Search") starting with `trimSpecialCharacters(name)`
(`utils/format.ts`) and the author, and searching at once if there is any. No
name: note "Please enter book name". `searchOpenLibrary(name + " " + author)`
(`utils/catalog/openLibrary.ts`). "Details come from Open Library. What it does
not know, such as a description, stays as it is." `.metadata-status`:
"Searching…", "No metadata found", "Failed to fetch metadata" (`aria-live`).
Results as a radio group "Results" of `.metadata-result` (`is-on`): cover 48px,
`.metadata-result__text` with title, author, and "year · publisher · ISBN n".
"Apply" is off until one is chosen; it hands over `{ name, author, publisher,
cover, published (the year), subject (subjects with ", "), isbn }`. An answer
that comes after a newer search is dropped.

## Library folder (`localFileDialog`)

`folder.jpg`. "Never lose your data", with `LazyLottie` `animation="safe"`
(120px high, once). Escape and the cross only close it: nothing is decided.
`LocalFileManager` is in `utils/file/localFile.ts`.

- Text: "Grant access to local folder to save your data and reduce the risk of
  data loss". If `getPermissionStatus()` says `needsReauthorization`: in the app
  "{{app}} needs to open your library folder again:" (`APP_NAME`) and the
  folder's name, in a browser "Need to reauthorize the access to directory", the
  name, a comma and "Please click the allow on every visit button to avoid this
  popup once and for all". With `hasNativeFolder()`
  (`utils/mobile/nativeFolder.ts`) also the hint "Open Documents, make a new
  folder there and choose it. Android doesn't allow the whole storage or the
  Download folder itself."
- First button "Keep my data inside the app" (`isTauri()`) or "Continue to store
  in the browser": `confirmBrowserStorageWarningAsync(true)`; yes:
  `ConfigService.setItem("isUseLocal", "no")`, close.
- Second button "Select folder", or "Authorize" for reauthorization
  (`ensureDirectoryAccess()`; only when it really has access go on as below).
- Select: not `isSupported()`: note "Your browser doesn't support local file
  access". `requestDirectoryAccess()`; none: problem "Failed to get folder
  access permission". Otherwise a loading toast "Granting access to local
  folder, please wait" (id `local-folder-access`). If `listFiles("config")` has
  no `books.db`, copy the library with `exportToLocalFile()`. That fails:
  `clearStoredAccess()` and the problem "Your library couldn't be copied to this
  folder. It is still safe inside the app."; nothing is switched. Otherwise
  `setItem("isUseLocal", "yes")`, "Local folder access granted successfully",
  fetch books, 2 s later `/manager/home`; the dialog shows `LazyLottie`
  `success` (80px) and "Setup successful" without buttons. Another error: as in
  Settings → Data.

## Loading (`loadingDialog`)

"Please wait" without a cross or buttons (`hideClose`); Escape and a press beside
it do nothing. A moving bar (`role=progressbar`, name "Loading"); still with
"reduce motion".

# In the reader

`src/pages/openReader` is this project's own; change it for these two settings.
The `reader:` steps say what must stay, the `fix: reader` ones what is new.

## Shortcuts

The keys of `shortcutConfig` replace the fixed ones in `onKey`, which listens in
the book's pages and in the document around them. Read them when a book opens;
the settings can't be opened over it. Put the decision (event, keys, situation →
action) into a function with unit tests.

- `nextPage`, `prevPage`: a page forward or back. ↓ and ↑ on their default
  actions keep going a few lines in scrolling mode (`stepVertically`); on other
  actions they do that. → is always the next page, as now.
- `nextChapter`, `prevChapter`: `goChapter`.
- `searchInBook`: opens the search and puts the cursor into its field; the
  browser's own search stays closed. Open already: into the field.
- `openToc`, `openLeftPanel`: the panel at the left on "contents".
  `openBookmarkList`: on "bookmarks". `openNoteList`, `openHighlightList`: on
  "highlights", which lists both. With the panel open on another tab they
  change the tab; on that tab they close it. A pinned panel (`isTocDocked`)
  stays, only its tab changes; `openLeftPanel` closes and opens the way the
  button does.
- `openRightPanel`: the reading options, open and closed.
- `createBookmark`: `toggleBookmark`.
- `selectionNote`, `selectionHighlight`, `selectionSpeak`, `selectionSearch`: as
  the buttons of the bar over the selected text; the highlight takes the last
  used style and colour. They also work while the bar is hidden (below), and do
  nothing without selected text.
- `toggleFullscreen`: in the app `getCurrentWindow().setFullscreen(…)` (allow
  `core:window:allow-set-fullscreen` in `src-tauri/capabilities/default.json`;
  not on Android), in a browser `requestFullscreen` / `exitFullscreen`. Leaving
  the reader ends it. The app's own title bar is hidden meanwhile
  (`--titlebar-h` is 0).
- `exitReader`: leaves full screen if it is on, otherwise saves the position and
  leaves the book, like the button.
- **Escape** first closes what is open: a menu, a note being written, the bar,
  Ask AI, a panel. Only when nothing was open does it do its action. This holds
  whatever `exitReader` is set to.
- Keys typed into fields never count (`INPUT`, `TEXTAREA`, `SELECT`,
  `contenteditable`), except Escape, and combinations with Ctrl or Alt that
  don't write anything. Keys that a control in focus uses itself (Space or Enter
  on a button, arrows on a slider or tab, moving in a panel that scrolls) stay
  with it. On Macs Command counts as Ctrl, too.
- A match stops the browser's own action (`preventDefault`), a key held down
  repeats only page turns.
- `bossKey` and `toggleFishMode` do nothing.
- Where the reader shows a key in a tip or list, it shows the chosen one.

## No popup when selecting texts

With `isDisablePopup` = `"yes"` selecting text doesn't bring up the bar
(`selectionBar.tsx`). A right click on the selected text does, instead of the
browser's menu, and it then works and closes as always. A right click elsewhere
is the browser's. On touch, where there is no right click, a long press selects:
a second long press on the selection is a `contextmenu` event and does the same.

# Do differently from the old code

Each has a `fix:` step, unless it says otherwise.

1. With the trash off, a book taken from a shelf was deleted for good, though
   the text said it wouldn't be. The table above holds: only `isDeleteShelfBook`
   deletes from a shelf.
2. With the trash off, deleting one book emptied the whole trash. Only what was
   chosen goes.
3. A book deleted for good stays in no list, `topBooks` included.
4. "Add to shelf" changed the mode without opening the shelf. It stays on the
   page; `usePage.ts` in `pages/manager` may lose its workaround for this.
5. The menus and the sort menu work with the keyboard and on touch, their
   submenus stay open under the mouse, and none leaves the window.
6. Everything that can be pressed in the settings is a button, or a real field.
7. The switch for MaiMemo showed "off" after opening the window again.
8. Providers on the user's own machine (`ollama`, `lmstudio`, `vllm`) need no
   API key for testing and saving either; no `Authorization` is sent. Check that
   Ask AI works with an empty key (`utils/ai/assistants.ts`, `utils/request`).
9. Recording a second shortcut left an empty one behind.
10. Escape while renaming a shelf closed the whole dialog.
11. A folder that couldn't be opened was reported as a success, partly in
    English (no step).
12. Highlight rules show their style's translated name (no step).
13. The built-in TXT parsers are aligned left like the other rows (no step;
    `settings-chapter.jpg` shows them centred).
14. Escape closes a picture's or font's preview, not the settings (no step).

# Order of work

1. `shortcutUtil` and the lists of settings, with unit tests.
2. The settings window and its pages, one after another.
3. The menus.
4. The dialogs, `deleteDialog` first.
5. The reader.

Commit and push after each part. After each: `npx tsc --noEmit`, the unit tests
(`npx vitest run`), and the steps of that part. `compat/README.md` says how to
run them; without a browser of its own Playwright needs `CHROMIUM_PATH`.

# At the end

- All of `compat/ui/run.mjs` and `compat/run.mjs` pass, `npx tsc --noEmit`, the
  unit tests and `npx vite build` too.
- None of the old files is left, and no rule, picture, or text key (in all 41
  files) that only they used. `sampleQuestion` is still used by
  `popups/popupAssist`, `readingThemes` by the reader (three themes: `{ id,
  title, backgroundColor, textColor }`; Light `rgba(251,248,242,1)` /
  `rgba(43,39,34,1)`, Sepia `rgba(241,229,207,1)` / `rgba(77,60,40,1)`, Dark
  `rgba(44,47,49,1)` / `rgba(232,225,212,1)`; other code recognises the dark
  background by its value). The questions, with `mode`, `emoji`, `question`:
  `ask` 📖 "Summarize this chapter for me", `ask` 📃 "What are the key points of
  this chapter", `chat` 📰 "Recommend me some books from Colleen Hoover", `chat`
  🗞️ "Explain Stoicism and its principles to me".
- Styles for the settings that `dialogShared.css` or `theme.css` still hold and
  nobody uses are gone.
- `docs/rewrite/phase-4/` (the pictures) is deleted, and this text says so.
- `docs/ROADMAP.md` ("Replacing Koodo's code", phase 4) says what is where now;
  `AGENTS.md` too, where it names these files.
