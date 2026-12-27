<div align="left">

<img src="./docs/images/logo.png" width="96" height="96" alt="ebuck readeer logo"/>

# ebuck readeer

**A calm ebook library, reader and reading journal for Windows, Android and the browser.**

English | [简体中文](./README_cn.md) | [हिंदी](./README_hi.md) | [Indonesia](./README_id.md) | [Português](./README_pt.md) | [Türkçe](./README_tr.md)

[Features](#features) · [Install](#install) · [Develop](#develop) · [Roadmap](./docs/ROADMAP.md) · [Credits](#credits-and-licence)

<img src="./docs/images/library.webp" width="860" alt="The library: book covers in a grid, with the sidebar on the left"/>

</div>

ebuck readeer keeps your books, what you want to read, and what you have
read in one place. It is a fork of
[Koodo Reader](https://github.com/koodo-reader/koodo-reader) with a new
design, a new open-source book engine and a [Tauri 2](https://tauri.app)
app instead of Electron. There is no account and no tracking.

## Screenshots

| Reading | Your own themes |
| --- | --- |
| <img src="./docs/images/reader.webp" alt="A page of Moby-Dick in the reader"/> | <img src="./docs/images/themes.webp" alt="Reading options with saved custom themes"/> |
| **Reading journal** | **Books you have read** |
| <img src="./docs/images/journal.webp" alt="Daily and yearly goals, streak and reading time"/> | <img src="./docs/images/read.webp" alt="The Read list with ratings and the copies you own"/> |
| **Dark look** | |
| <img src="./docs/images/dark.webp" alt="The library in the dark look"/> | |

**On a phone**

<p>
  <img src="./docs/images/phone-library.webp" width="240" alt="Library on a phone"/>
  <img src="./docs/images/phone-reader.webp" width="240" alt="Reader on a phone"/>
  <img src="./docs/images/phone-journal.webp" width="240" alt="Journal on a phone"/>
</p>

## Features

### Reading

- **Formats:** EPUB, PDF, MOBI, AZW, AZW3 (without DRM), FB2, FBZ, CBZ,
  TXT, Markdown, DOCX and HTML.
- **Layout:** one page, two pages or scrolling. Font size, line, letter and
  paragraph spacing, margins and alignment.
- **Themes:** Light, Sepia and Dark, plus up to 50 themes of your own with
  colours for the background, text, headings and links.
- **Fonts:** built-in fonts, fonts you add, and the fonts on your computer,
  with a search box.
- **Turning pages:** arrow keys, Page Up/Page Down, mouse wheel, trackpad or
  a swipe. Ctrl+Right and Ctrl+Left go to the next and previous chapter. On a phone, tap the right
  or left side. Seven page turn effects:
  paper curl, cover, slide, fade, words, random words and depth, or none.
- **Screen stays on** while you read; after ten minutes without a touch it
  turns off as usual.
- **Finding your way:** contents, search, bookmarks, go to page or chapter,
  and a progress bar that shows the chapter you are in.
- **Highlights and notes**: highlight, bold, underline, wavy underline,
  strikethrough and coloured text, in several colours.
- **Read aloud** with your device's voices, sentence by sentence.
- **Ask AI** about the selected text or the chapter, once you add your own AI
  model in Settings.

### Library and journal

- Shelves, favourites, tags for notes, and grid, list or cover views.
- **Wishlist** and **Read** lists, also for books you don't have as a file:
  search Open Library, type the details, or import a Goodreads or
  StoryGraph CSV. Add ratings and note which copies you own.
- **Journal** with daily and yearly goals, streaks and reading time.
- **Discover** free books from Project Gutenberg, or add any OPDS catalogue
  (Calibre, Kavita, Komga and others).
- Export notes and highlights as CSV, Markdown, HTML, TXT, PDF or JSON.

### Sync and backup

- Sync reading positions, notes, highlights, bookmarks, lists and reading
  time between devices through **your own WebDAV storage**, such as Koofr,
  Nextcloud or a NAS. Book files are not synced yet.
- Back up the whole library, books included, to one file.

### Platforms

| Platform | State |
| --- | --- |
| Windows 10/11 | Installer (`.exe`), with an optional frosted glass look |
| Android | APK for 64-bit ARM phones |
| Browser | Works in Chrome and Edge; books stay in the browser's own storage |
| macOS, Linux | Can be built from source, not tested |

## Install

There are no ready-made downloads yet. Build the apps on GitHub, without
installing anything:

1. Fork this repository, or use your own copy.
2. Open **Actions → Tauri build → Run workflow**.
3. When it finishes, open the run and download from **Artifacts**:
   `ebuck-readeer-windows` or `ebuck-readeer-android`.

The installer isn't signed, so Windows SmartScreen may warn you: choose
**More info → Run anyway**. On Android, allow installing from the app you
open the APK with.

## Develop

You need [Node.js](https://nodejs.org) 22.12 or newer and Git. The project
uses Yarn 1; Corepack fetches the right version.

```bash
git clone https://github.com/mostafa-h/koodo-reader.git
cd koodo-reader
corepack enable
yarn install
yarn start
```

Then open http://127.0.0.1:3000.

| Command | What it does |
| --- | --- |
| `yarn start` | Runs the app in the browser |
| `yarn tauri:dev` | Runs the desktop app (needs Rust) |
| `yarn build` | Builds the web version into `build/` |
| `yarn test` | Runs the unit tests |
| `yarn typecheck` | Checks the types |

[TAURI.md](./TAURI.md) explains the desktop and Android builds.
[AGENTS.md](./AGENTS.md) describes how the code is organised.
[docs/ROADMAP.md](./docs/ROADMAP.md) lists what is done and what is next.

## Translation

The app's texts are in [`src/assets/locales`](./src/assets/locales), one
file per language, with [`en.json`](./src/assets/locales/en.json) as the
source.

You can translate the app yourself, or choose other words for a language it
has: Settings → General → My translations → Add a language. Texts without a
translation show in English. A translation can be exported as a file for
others, who import it in the same place. To have it added to the app, open an
issue with the form "Submit a translation".

## Credits and licence

ebuck readeer is based on
[Koodo Reader](https://github.com/koodo-reader/koodo-reader) by App by Troye
and its contributors. It is a separate project, so please don't take problems with
this app to them.

It also builds on [foliate-js](https://github.com/johnfactotum/foliate-js),
[PDF.js](https://github.com/mozilla/pdf.js) and [Tauri](https://tauri.app).

Free software under the [GNU AGPL 3.0](./LICENSE), like Koodo Reader.
