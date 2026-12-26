# Phase 6: the core, and the user's own translations

The last files that come from Koodo Reader, described so that they can be written
again without looking at the old code, and one new feature. How to write it is up to
whoever writes it. The translations are described in `phase-6-translations.md` and are
written by others at the same time.

**Nothing looks or works differently afterwards**, except for the points under "Do
differently from the old code" and the new feature. `core:`, `look:` and all older
steps in `compat/ui/` compare with results saved from the old code; `languages:` steps
and the last two `core:` steps are new and fail until it is done.

## Rules for writing the new code

1. **Never open the old versions of these files**: not in the working tree, not in git
   history (`git show`, `git diff`, `git blame`, `git log -p`), not on GitHub (this fork
   or Koodo Reader's own repository), and not through tools that print them, such as
   `grep` over the whole of `src`. Exclude them when searching. Listing names is fine.

   ```
   src/store/useAppStore.ts                 src/i18n.tsx            src/index.tsx
   src/utils/request/common.ts, aiParams.test.ts                    index.html
   src/utils/reader/{themeUtil,launchUtil,ttsUtil,styleUtil}.ts     tsconfig.json
   src/models/Note.ts                       src/constants/emptyList.tsx
   src/react-app-env.d.ts, react-augment.d.ts
   src/components/lazyLottie/**, src/assets/lotties/**
   src/components/readerSettings/switchRow/component.tsx, index.tsx
   src/assets/styles/{reset,global,style}.css, src/assets/styles/fonts/**
   public/assets/styles/theme.css           scripts/i18n-script.js
   .eslintrc.js, .prettierrc, .gitignore
   .github/ISSUE_TEMPLATE/submit_translation.yml, .github/instructions/i18n.instructions.md
   src/assets/locales/*.json except en.json
   ```

2. Before anything else, `git rm` these files (not the locales), so that none is read to
   be overwritten. `tsc` then names what is missing. Look at `git status` and
   `git diff --stat`, never at the diff of a deleted file.
3. Everything else in `src`, `compat` and `docs` is this project's own and may be read.
   `src/assets/styles/tokens.css` holds the design tokens; it is ready to use.
4. If something can't be worked out from here, from the callers or from the tests, ask.
   Don't look at the old file.
5. Class names, `id`s and accessible names in this text are used by the tests. All other
   names are free, and so is how files are split, but `compat` and callers import
   `src/store/useAppStore.ts` (`useAppStore`), `src/i18n` (default, `changeLanguage`),
   `src/utils/request/common.ts` (`aiRequest`, `chatStream`) and
   `src/utils/reader/ttsUtil.ts` (default): keep those. The tests are not changed to make
   something pass; if one is wrong, ask. The new steps never ran against working code, so
   a wrong one is possible.
6. No setting or record changes its form: older versions on other devices use the same
   library and backups.
7. Comments in plain English and only where they help. No new packages. Visible text goes
   through `t()`. All texts needed are in `en.json` already. If another is needed, add it to
   `en.json` only and name it in your report: the other languages are being written now.
8. Icons come from `components/ui/icon`; add simple line icons of your own there.

"Setting" below is a value of `ConfigService.getItem`, "reader setting" one of
`getReaderConfig`; yes/no settings are stored as "yes" and "no".

# Part 1: the core

## The store (`useAppStore`, Zustand)

Six slices: `manager`, `book`, `reader`, `sidebar`, `backupPage`, `collection`. Their fields,
start values and all `handle…` functions are in the result of "core: what the store
starts with" in `compat/ui/expected.json`; the callers show the arguments. Each `handleX`
sets one field of one slice (`handleSetting` → `isSettingOpen`, `handleShelf` →
`shelfTitle`, …), except:

- `handleDeleteDialog(isOpen, isDeleteAllBooksInTrash = true)` sets both fields.
- `isDockedRight` and `isCollapsed` start from the reader settings of the same name.
- `handleFetchBookSortCode`, `handleFetchNoteSortCode`, `handleFetchViewMode` read the reader
  settings `bookSortCode`, `noteSortCode` (JSON `{sort, order}`) and `viewMode` (else
  "card"). Nothing stored or broken text: sort 1, order 2.
- `handleFetchBooks` reads the books' keys, the collections and `deletedBooks`, sorts and
  sets `manager.books` and `manager.deletedBooks`, both lists of `{ key }`. Deleted books
  are only in the second, in the order of the setting `deletedBooks`. `order` 1 is ascending, 2 descending:

  | sort | by | collections |
  | --- | --- | --- |
  | 1 | order 2: `recentBooks` first in its own order, then the rest as stored; order 1: all of it backwards | sorted along, after the books when not recent |
  | 2 | name, numbers by value, upper and lower case alike | sorted along |
  | 3 | key, as a number | sorted along |
  | 4 | time read (`readingTime`): order 2 longest first, then the unread as stored; order 1 backwards | by name at the end |
  | 5, 7 | `BookUtil.getBookKeysWithSort("author" or "size", "ASC" or "DESC")` | by name at the end |
  | 6 | progress (`recordLocation[key].percentage`; collections `getCollectionPercentageNumber`): order 2 highest first, then what has none; order 1 backwards | sorted along |

- `handleFetchNotes` sets `highlights` and `notes` with
  `ConfigUtil.getNotesByBookKeyAndTypeWithSort`, by `key` for sort 1 and `percentage`
  otherwise, and `handleFetchBookmarks` sets `bookmarks`; both without those of deleted books.
- `handleFetchAssistants` sets `assistants` from `loadAssistants()`; a toast says when it fails.
- Everything that fetches returns a promise that ends when the store is set (the old
  ones partly didn't).

Fields and functions that nobody uses can go; then ask for their lines in the saved result
to be taken out.

## Requests to AI services (`utils/request/common.ts`)

- `aiRequest(url, "GET" | "POST", headers, body?)` → `{ ok, status, statusText, body }`, `body` as text.
- `getDefaultAIRequestParams(providerId)`: `CommonTool.getDisableThinkingParams` as JSON with two
  spaces, "" when there are none. `getAIRequestParams(providerId, { isCustomAIRequestParams,
  customAIRequestParams })`: the same parameters as an object; when the switch is on, only what
  the user typed, `{}` when that is empty, broken or not an object.
- `chatStream(url, providerId, apiKey, model, prompt, chat, onMessage, params?)`: a POST to
  `<url without slashes at the end>/chat/completions`, read as server-sent events (`sse.js`).
  Body: `model`, `messages` (the last five of `chat` and the prompt as `{role:"user", content}`),
  `stream: true` and the parameters. `Authorization: Bearer <key>` only with a key.
  `onMessage({ text })` gets each piece of `choices[0].delta.content`. A `<think>…</think>` block is
  left out with the blank space after it, also when the tags come in pieces; after the first
  one everything passes. Pieces that aren't JSON are skipped. It ends with `{ done: true }` at
  `[DONE]`, at a `finish_reason` or when the connection closes, and fails with an `Error` when the
  service answers with an error, in place of the stream or inside it: its message is the status and
  what the service says (`error.message`, `message` or `error`), at most 200 characters, no web
  pages, "" when nothing is known.
- Unit tests for the parameters and for the splitting of the think block.

## Start of the app (`index.html`, `index.tsx`, `launchUtil`, `i18n`)

- `index.html`: title "ebuck readeer", icons `favicon.svg`, `favicon.png` (64x64),
  `apple-touch-icon.png`; viewport with `viewport-fit=cover`; background `#f6f1e7`, with a dark device
  `#1f1c18`, before any style is there; `color-scheme: only light` for the page (books would get a black
  sheet otherwise); `#root` fixed over the whole window; a line for browsers without JavaScript.
  Classic scripts from `/lib`: `sqljs-wasm/sql-wasm.js`, `pdf-lib/html2canvas.min.js`,
  `pdf-lib/pdf-lib.min.js`, `vex-js/vex.combined.min.js` with its two styles `vex.min.css` and
  `vex-theme-wireframe.min.css`; vex gets the class name `vex-theme-wireframe` and doesn't close by a click
  beside it.
- `index.tsx`: the bundled fonts (`@fontsource-variable/dm-sans` and `…/wght-italic.css`,
  `@fontsource/dm-serif-display/400.css`, `@fontsource-variable/lora` and `…/wght-italic.css`), the styles,
  then in this order: `initSystemBars`, theme, system font, `migrateConfig`, `applyReadingDefaults`,
  `installInputModality`, `initExternalLinkGuard`, the user's CSS, the background picture, the router in
  `#root`, the theme colour.
- Theme: reader setting `isOSNight` says whether the device is dark; settings `appVersion` (package.json) and
  `appPlatform` (name and version of the browser). Without a reader setting `appSkin` this is a new user:
  `isNewUser`, `isUpgradedConfig`, `isUpgradedStorage` "yes" as settings, `appSkin` "system" and, when it isn't
  set, `isHideBackground` "yes" as reader settings. `data-theme` of `<html>` is "dark" for `appSkin` "night", or
  "system" on a dark device, else "light". Then `resetSystemBarColor()` and `initGlass(isDark)`.
  `react-device-detect` was only used for the platform's name; do without it if that is simple.
- System font, reader setting `systemFont`: the body's own font with `!important`; one of the user's fonts
  (`FontUtil.isCustomFont`) is loaded from `FontUtil.getFontUrl` in an `@font-face` in the style element
  `custom-system-font-style`. Empty: nothing of it is left.
- The user's CSS: reader setting `customSystemCSS`, when `isCustomSystemCSS` is on, in the style element
  `custom-system-style`; after all other styles.
- Background picture: reader setting `appBackgroundImage` (`BackgroundUtil.getImageMeta`, `loadImage`) fills
  `#root`: cover, center, fixed. `#root` has the colour `var(--app-bg)`, or none when `isMergeWord` is
  on (the window is see-through then).
- The three are also called by the settings when something changes there.
- Texts: i18next with react-i18next. English is bundled, other files are loaded when they are chosen
  (`import.meta.glob`); codes have no dash (`zhCN` is `zh-CN.json`). The keys are whole English
  sentences: no key separator; no escaping, React does that. What is missing is English.

## Smaller parts

- `ttsUtil`: `setTextRules(rules)` keeps those of type "replace" and "delete" (`TextRule` in
  `utils/reader/textRules.ts`), `applyTextRules(text)` applies them in order, everywhere in the text. With
  `matchType` "regex" the pattern is a regular expression and `$1` works in the replacement; otherwise
  both are plain text. A broken pattern is skipped.
- `models/Note.ts`: `NoteType` ("text", "markdown", "html"), `normalizeNoteType` (anything else is "text") and the
  record. An interface and a function that makes one are better than a class with eleven arguments.
- `constants/emptyList.tsx`: what a page says when it is empty, by `mode` (home, favorite, note, highlight,
  shelf, trash); the texts are in the steps and in `en.json` ("Empty library" and so on).
- `SwitchRow` (`title`, `isEnabled`, `onClick`, `variant` "setting" or "panel", `style`): Radix Switch
  (`@radix-ui/react-switch`) with its title as `<label>`; classes of the switch are in `switchRow.css`
  (`single-control-switch ui-switch`, `is-on`, knob `ui-switch__knob`). The row is
  `setting-dialog-new-title setting-switch-row` with `setting-switch-row__title` in the settings, and
  `single-control-switch-container` with `single-control-switch-title` in panels. A click on switch or
  title doesn't reach what is around it. A low switch (34 × 18) as it is now.
- Types for the global `vex`, for `File.path`, for `webkitdirectory` on inputs and for what else `tsc` misses.
- `tsconfig.json`: strict (without `noImplicitAny`), bundler resolution, `react-jsx`, only checks. `.gitignore`: what this
  project makes (`git status` stays clean after an install, a build, the tests and a Tauri build).
  Prettier: two spaces, double quotes, 80 columns, commas as in ES5. No ESLint.
- `.github`: the form for a translation says how a translation is made in the app and asks for the exported
  file; the rules for texts say what `src/assets/locales.test.ts` checks.
- `package.json`: name `ebuck-readeer`, no author's e-mail, private; it keeps `AGPL-3.0` and "based on Koodo
  Reader". Check that nothing uses the old name (`src-tauri`, workflows, `docker` files).

## Styles

- `theme.css` in `public` goes; `tokens.css` is imported by `index.tsx` and what else was in it moves to the
  component it belongs to, or to a small file for the whole app. Most of its rules were for names that
  nothing uses any more. The steps say where something is missing: `look:` steps compare places, sizes and
  colours; look at every page, dialog and panel yourself too, day and night.
- For the whole app: a reset of your own; body and form fields in `--font-ui`, `--app-bg`, `--text-color`; the
  page itself never scrolls and its text can't be selected, except in fields and where a component allows it;
  no list signs, no borders of tables; links in `--link-color` without a line; no grey flash on a tap; no outline
  on focus, `--focus-ring` for the keyboard (`html[data-input-modality="pointer"]` marks a mouse or finger:
  see `utils/ui/inputModality.ts`); `--safe-top`, `--safe-bottom` from `env(safe-area-inset-…)`, `--titlebar-h` starts as
  `--safe-top`; sliders with a line of 3px and a round knob of 11px in the accent colour.
- `.center` (a flex box that centers), `.custom-confirm-width` (580px, at most 95%) and `.drag-background`
  (`--drag-bg`) are used by several parts.
- Icon font: gone, with `style.css`. The search box, the arrow of the sort button and the sync
  button in the header (it turns while syncing) use `components/ui/icon` at the same size. The steps know
  `.icon-…` names in some places: tell me which, I'll adapt them.
- Animations: gone, with `lottie-react`. The window for the library folder shows a round icon of the app's
  own style in their place (a folder; a check mark when done), about 56px.

## Do differently from the old code

1. Sorting by time read sorted by the order in which books were first opened.
2. The **theme colour** (`themeColor`, Settings → Appearance; "default" or a colour) changed only a few
   buttons. It is the accent now: it replaces `--accent`, `--accent-hover`, `--accent-light`, `--accent-soft` and
   `--on-accent` while it is chosen. As text and as a button it has to be readable, by day and by night (4.5:1
   against `--app-bg` and `--surface-1`, and `--on-accent` on it): a colour that isn't is made darker or lighter as
   little as needed, one that is stays as it is. Unit tests for that.
3. The words of a book's title or a search aren't changed by anything here.

# Part 2: the user's own translations

In Settings → General, under Language. Someone can translate the app into a language it doesn't
have, or make their own version of one it has, and pass it on as a file.

**What is stored**: setting `customLanguages`, `{ [id]: { id, language, name, texts } }`. `id` is
`<language>-x-<six letters or digits>`, a valid language tag, so dates and plural rules come out right wherever
the app passes `i18n.language` on (check `getDateLocale` and others that change the code). `language` is
a code such as "fi", `name` what the user calls it, `texts` only what is translated, by the keys of `en.json`
(and their `_few`, `_many`… forms, where the language has them). It goes into backups (`BACKUP_CONFIG_KEYS` in
`utils/file/configUtil.ts`). A chosen own language is stored in the reader setting `lang` as its `id`. If it isn't there,
or `lang` is a language that was removed (`pl`…), the app and the select show English; the
setting stays as it is until the user chooses.

**Showing them**: what is empty, or has other marks than the English text (`{{count}}`), is shown in English,
not in another language (`load: "currentOnly"`). Changes show at once.

**In the settings**: own languages stand in the Language select after the built-in ones, by name. Below it a
section "My translations" with the hint "Translate the app into a language it doesn't have, or choose other
words for one it has. A translation can be shared as a file.", one row for each with its name, "{{done}} of {{all}} texts
translated" and icon buttons "Edit translation: <name>", "Export translation: <name>", "Delete translation: <name>", and the buttons
"Add a language" and "Import a language".

- **Add a language**: a small `Modal` of that name. "Language": a select of about 180 languages, each in its own
  name (`Intl.DisplayNames`), sorted; "Name of the language": filled in from it until the user types; "Start
  with": "No texts" or one of the built-in and own languages, whose texts are copied. "Add" (nothing without a language and a name) opens the
  editor.
- **The editor**: `Modal` "Edit translation: <name>", size lg, class `language-editor` on what holds its content;
  the whole screen on a phone. At the top the name, the progress, a search ("Search texts", type search,
  finds English and own words) and a switch "Only texts without a translation". Below, every text: the English
  one above and a field with it as accessible name; fields grow with their text and are
  written right to left where the language is (`dir="auto"`). Texts with a number show a field for each form of the language, named
  by example ("{{count}} books" for 1, 3, 5…). "Leave a field empty to show the English text." With wrong marks:
  "Keep {{marks}} as in the English text. Until then the English text is shown." 960 fields must open and
  scroll smoothly, also on a phone (`content-visibility` or only what is seen; the steps count more than 800 fields in
  the page). A text that was just translated doesn't jump away while it is typed in with the switch on. Everything is stored while typing, at the latest when
  the window closes. "Use this language" chooses it (only shown when it isn't). Buttons for export too.
- **Export**: `saveFile` (also saves on Android), `ebuck-readeer-language-<name>.json` (without characters a
  file name can't have), with two spaces: `{ "app": "ebuck readeer", "type": "language", "version": 1, "language", "name",
  "texts" }`. `texts` has every key in the order of `en.json`, "" where nothing is translated, so that the file can
  also be filled in with a text editor.
- **Import**: `pickFiles(".json")`. Our own file, or a plain object of texts such as the files in `src/assets/locales`:
  then the window "Add a language" asks for language and name first (language guessed from the file's name). Only
  texts of this app are taken, only strings, without empty ones; keys such as `__proto__` do nothing. Nothing to take, no JSON, larger than 2 MB, or a language that
  isn't a language code: "This isn't a translation of this app". A name that is there already is asked about: "Replace it",
  "Keep both" (a number is added to the name), "Cancel". At the end a toast "{{count}} texts imported"; the language isn't chosen by itself.
- **Delete** asks first with `vexComfirmAsync`-like words, "This translation will be deleted. Export it first if you want to keep it."
  in the app's own dialog (`alertdialog`, see `components/dialogs/deleteDialog`). If it was in use, `lang` is "en".
- The storage of a browser is full at about 5 MB: a failed save says "Error happened" and doesn't lose
  what is on the screen.
- Unit tests for reading a file, for the marks and for the ids.

# At the end

- `node compat/run.mjs`, `node compat/ui/run.mjs`, `npx tsc --noEmit`, `npx vitest run` and `npx vite build`
  pass (`src/assets/locales.test.ts` only once the translations are there). `compat/README.md` says how to run them;
  Playwright needs `CHROMIUM_PATH=/opt/pw-browsers/chromium`. Unused packages are removed with yarn 1 (`yarn.lock` follows).
- Look yourself at the library, a book with its panels, every settings page, the dialogs and the editor, day and
  night, on a phone size too, and with a theme colour.
- AGENTS.md follows (styles, languages). Commit and push after each part.
