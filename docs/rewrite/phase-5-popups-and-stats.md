# Phase 5: popups and stats

What Ask AI, the library's note editor and the page "Reading Stats" do and look
like, written down so that they can be written again without looking at the old
code. How to write it is up to whoever writes it.

- **Reading Stats keeps its look** and what it does. `stats:` and `look: stats`
  steps in `compat/ui/` compare with results saved from the old page; pictures
  were in `docs/rewrite/phase-5/` and were deleted when the page was done.
- **Ask AI and the note editor get the design of the app's own dialogs and
  panels.** There are no pictures: they should look like `components/ui/modal`
  and the reader's panels. `popups:` steps say what must stay; `fix:` steps what
  is new, and fail until it is done.

Where this text and a saved result differ, the result wins, except for the
points under "Do differently from the old code".

## Rules for writing the new code

1. **Never open the old versions of these files**: not in the working tree,
   not in git history (`git show`, `git diff`, `git blame`, `git log -p`), not
   on GitHub (this fork or Koodo Reader's own repository), and not through
   tools that print them, such as `grep` over the whole of `src`. Exclude them
   when searching. Listing file names is fine.

   ```
   src/components/popups/**        src/components/colorOption/**
   src/components/stats/**         src/pages/stats/**
   src/utils/reader/noteUtil.ts, noteUtil.test.ts, docUtil.ts
   ```

2. Before anything else, `git rm` these folders and files, so that none is read
   to be overwritten. `tsc` then names what is missing. Look at `git status` and
   `git diff --stat`, never at the diff of a deleted file.
3. This project's own work may be read: `src/components/ui`,
   `src/components/{noteTag,noteContent,readerSettings,dialogs}`, `src/pages/
   manager`, `src/pages/openReader`, `src/containers`, `src/engine`, the rest of
   `src/utils`, `compat`, and `public/assets/styles/theme.css` lines 1 to 140
   (the design tokens).
4. `src/store/useAppStore.ts`, `src/utils/request/common.ts` and the rest of
   `theme.css` are Koodo's and get their turn in phase 6. Read them for names and
   types, change them only where this text says so, and don't copy from them.
5. If something can't be worked out from here, from the callers or from the
   tests, ask. Don't look at the old file.
6. Class names, `id`s and accessible names in this text are used by the tests.
   Keep them. All other names are free, and so is how files are split; the new
   ones don't have to be where the old ones were. The tests are not changed to
   make something pass; if one is wrong, ask. The `fix:` steps never ran against
   working code, so a wrong one is possible.
7. No setting or record changes its form: older versions on other devices sync
   with this one.
8. Comments in plain English and only where they help. No new packages. Every
   visible text goes through `t()`/`Trans`; keys are the English texts in
   `src/assets/locales/en.json`, and what it shows can differ from the key
   ("Reading Assistant" shows "Reading"). A new key goes into all 41 files,
   translated.
9. Icons come from `components/ui/icon` (add simple line icons of your own
   there), not from the `icon-…` font. Colours and sizes come from the tokens.

Words such as **store**, **reader setting** and **done / problem** as in
`phase-4-settings-and-dialogs.md`.

# Ask AI

Shown by `pages/openReader/textTools.tsx`, which may be changed freely. It opens
from the bar over selected text. While it is open the store says so
(`viewArea.menuMode` `"assistant"`, `isOpenMenu`); how that is kept may change if
`openAskAI`, `closeAskAI`, `useCanAskAI` and `useIsAskAIDocked` go on working for
the reader.

```
div.ask-ai                       role=dialog (not modal), name "Ask AI"
  header   the title "Ask AI", IconButtons "Move", "Pin to right" / "Unpin", "Close"
  row      tabs (role=tab) "Reading Assistant" (first) and "Chat Assistant";
           the model (select); IconButtons "Clear chat history", "Export chat history"
  div.ask-ai__messages           this one scrolls
    div.ask-ai__message          .is-user or .is-answer
  the ready-made questions       buttons
  textarea#assist-input, Button "Send"
```

**Opening.** The selected text and a line break are put into the field, which gets
the focus with the cursor at its end. When it is open already (pinned) and
another text is asked about, that text replaces what is in the field. It shows
the newest messages, whatever `isManualScroll` says; also after changing the tab.

**Closing.** The cross, Escape (the reader calls `closeAskAI`) and a press beside
it. Pinned, only the cross and Escape: the book stays usable. The focus goes back
to the book.

## Where it is

- Free: a floating window (`--surface-1`, `--radius-lg`, `--shadow-pop`) over a
  dimmed page (`--drag-bg`). First 500 × 400px, in the middle at the bottom.
  At least 300 × 200px, and always inside the window (below the title bar,
  `--titlebar-h`): a stored place or size that doesn't fit is only shown smaller
  or moved, also when the window changes.
- "Move" (icon `grip`): dragging moves it; so does dragging the empty part of
  the header. Arrow keys on the button move it by 20px. The place is stored in
  the reader setting `popupBoxPosition` as JSON `{ left, bottom }`: the middle of
  the window in % of the width, its lower edge in % of the height.
- "Resize": a small handle in the upper right corner. The left and lower edges
  stay where they are. Arrow keys on it change the size by 20px (up is higher,
  right is wider). Stored in `popupBoxSize` as JSON `{ width, height }` in px,
  together with the place.
- "Pin to right": 320px wide at the right edge, the full height below the title
  bar, without dimming; the page and the toolbar keep clear of it
  (`.is-tool-docked` in `openReader.css`, 299px so far). Store
  `reader.isDockedRight` / `handleDockedRight`, reader setting `isDockedRight`
  `"yes"`/`"no"`. Dragging it by its header unpins it and moves it along;
  letting go within 50px of the right edge pins it, which is shown while
  dragging. "Unpin" puts it back to its stored place.
- Mouse, touch and pen (pointer events). A drag selects no text.
- **Phones** (up to 767px wide): from edge to edge at the bottom, 85% of the
  height, round corners only at the top, clear of `--safe-bottom`; no "Move",
  "Resize" or pin. `isDockedRight` is left as it is but counts as off, so the
  page keeps its width.

## Talking

Each tab has its own messages for each book, `{ role: "user" | "assistant",
content }[]`, in the object settings `aiAskHistory` ("Reading Assistant") and
`aiChatHistory` ("Chat Assistant") with the book's key; the last 50 are kept.

- **Sending**: "Send", or Ctrl (Command) + Enter; Enter alone is a new line, and
  nothing is sent while a word is being composed. Text of nothing but blanks isn't
  sent. The field is emptied. While an answer is on its way another question
  isn't sent, and stays in the field.
- The ready-made questions are `constants/sampleQuestions.ts` with the `mode` of
  the open tab (`ask`, `chat`): emoji, blank, translated text. A press sends the
  translated text and leaves the field alone.
- The question is stored and shown at once; then "Thinking, please wait..." with
  a moving sign until the first piece comes; then the answer as it grows.
  When it is complete it is stored.
- `chatStream(endpoint, providerId, apiKey, modelId, prompt, earlier,
  onMessage, config)` from `utils/request/common.ts`, with what `config` of the
  assistant (`manager.assistants[0]`) holds. `earlier` are the tab's messages
  before this question. `onMessage` gets `{ text }` for each piece; the promise
  ends with the answer. `prompt` is the reader setting `aiAssistancePrompt`, or
  `AppConfig.DefaultPrompts.aiAssistance`, then `"\n\nUser question: "` and the
  question. `{text}` in it stands for the text of the open chapter
  (`chapterText` of `textTools`), and for nothing in the other tab.
- While an answer grows the list follows to its end, unless `isManualScroll` is
  `"yes"`. It also follows after sending.
- Answers and questions are Markdown: `marked`, then `sanitizeUnsafeHtml`. Lists
  keep their marks, wide code and tables scroll by themselves, pictures fit in.
- Under each answer an IconButton "Copy" copies its Markdown ("Copied"). Under the
  last one, small and muted: "AI-generated content is for reference only. Please
  verify carefully as it does not constitute professional advice."
- Without messages: "Hi there! What questions do you have about this chapter?" /
  "Hi there! I'm happy to help with any questions about reading or learning".
- Placeholder: "Ask anything about this chapter" / "Ask anything about reading or
  learning". The field grows from one line to five.
- A new answer is announced to screen readers once, when it is complete.

**Clear chat history** empties the open tab for this book: "Deletion successful".

**Export chat history**: nothing there: note "Nothing to export". Otherwise
`saveFile` with JSON, indented by two: `{ bookName, mode: "ask" | "chat",
exportedAt: <ISO time>, messages }`, named
`ebuck-readeer-<Reading|Chat>-Assistant-<book's name>-<YYYY-MM-DD>.json` (local
date). `"success"`: "Export successful"; an error: "Failed to export".

**Model.** A select named "AI assistance model": the models added in the settings
(`readModels` in `containers/settings/aiSetting/models.ts`, by `displayName`),
then "Add new model". Choosing one stores its key in the reader setting
`aiAssistanceModel` and calls `handleFetchAssistants()`; nothing is sent. "Add
new model" saves the place in the book and shows the library
(`#/manager/home`, in this window) with the settings open at `ai`
(`handleSettingMode`, `handleSetting(true)`); the choice stays as it was. The old
reader setting `aiService` isn't needed any more; leave what is stored.

**Look.** User messages: `--accent-soft`, `--radius-md`, at the right, at most 85%
wide. Answers: no box, the full width. Text 15px/1.5. The open tab like other
tabs in the reader. In the pinned width everything fits without cutting names.

# The note editor

Shown by `pages/manager` while `manager.isShowPopupNote`, for the note whose key
is `reader.noteKey` (`cardList` sets both). It only edits what is there: making
new notes was the old reader's and is gone; the reader has its own editor, which
stays as it is.

A `Modal` with the class `note-editor-dialog`, titled "Note" ("Highlight" when
`notes` is empty), which a press beside it doesn't close.

- The quote (`text`), at most three lines, with a line in the mark's colour at its
  side, and an IconButton "Copy quotes": copies it, "Copying successful". A record
  without a text has neither.
- `textarea.editor-box` with `notes`; it gets the focus. Placeholder by type:
  "Write your note here", "Write in Markdown", "Write in HTML".
- Type: a group "Note type" of buttons with `aria-pressed`: "Plain text" (`text`),
  "MD" (`markdown`), "HTML" (`html`); `normalizeNoteType`. For the last two a
  preview (`NoteContent`) follows the typing, beside the text in a wider dialog,
  below it on a phone.
- Style and colour: `MarkPicker` of the reader (`pages/openReader/markPicker.tsx`;
  move it to a place both use, with its styles), with the styles the reader
  offers for the note's book (`marksFor`; PDFs have fewer).
- Tags: `NoteTag` with the note's `tag`.
- Buttons: "Delete note" or "Delete highlight" (quiet, at the left), "Cancel",
  "Save".

**Save**, or Ctrl (Command) + Enter: the record as it is stored now, with the new
`notes`, `type`, `tag` and, only if it was changed, `color`
(`"<style>-<colour>"`); `DatabaseService.updateRecord(record, "notes")`,
`handleFetchNotes()`, close. Only once, also with a key held down. An error:
"Operation failed", and it stays open.

**Delete** asks with `DeleteDialog` (title as on the button, the quote or the note
as its name), then `deleteRecord(key, "notes")`, `handleFetchNotes()`, close,
"Deletion successful".

**Closing**: `handleShowPopupNote(false)`, `handleNoteKey("")`. The cross,
"Cancel" and Escape close without saving. A note that is gone closes by itself.

# Reading Stats

`pages/stats`, default export without props. On opening `handleMode("stats")`.
When a search starts (`manager.isSearch`) it goes to `/manager/home` with mode
`home`, where the results are.

`ReadingTimeUtil` (`utils/core`, this project's own) counts:
`new ReadingTimeUtil(ConfigService, { registerUnloadHandler: () => () => {} })`.
Read its public methods first; nearly every number and label comes from there.

```
div.stats-page
  h1.stats-title "Reading Stats"
  div.stats-cards > div.stats-card (4)
    .stats-card-icon  .stats-card-value  .stats-card-label
  div.stats-chart-wrapper
    div.stats-section-title            the range in words
    ranges, .stats-range-pill          "7 Days", "30 Days", "3 Months", "6 Months", "1 Year"
    div.stats-range-picker             its button "Custom" (a .stats-range-pill with a calendar icon), .stats-range-popover
    button.stats-chart-tab (2)         "Bar Chart", "Line Chart", aria-pressed
    div.stats-book-picker              button.stats-range-pill.stats-book-trigger, .stats-book-popover
    the chart
  div.stats-leaderboard-wrapper        .stats-section-title "Reading Time Leaderboard"
    .stats-leaderboard-card            -cover, -rank, -name, -author, -time (.stats-leaderboard-…)
  div.stats-heatmap-wrapper            .stats-section-title "Reading Activity"
    .heatmap-month-label  .heatmap-weekday-label  .heatmap-col > .heatmap-cell  .heatmap-legend-cell
```

Nothing but the title shows until the numbers are there.

**Cards.** "Books read": books of the library with something stored in
`recordLocation`. "Total reading time": all days (`getDailyTotals`). "Reading
streak (days)": `getLongestStreak`. "Daily average": the total by the number of
days with reading. Times: `formatDuration`.

**Chart.** `recharts`, 220px high. The range starts at 30 days, and the chart with
bars; neither is stored. `getDateRange`, `getRangeStats(start, end, bookKey)`,
`bucketStats` with `dailyLimit: 92`, no weekly limit and the language; whole
minutes. The title is "Last 7 Days", "Last 30 Days", "Last 3 Months", "Last 6
Months" or "Last Year", or for an own range "Feb 5, 2026 – Feb 20, 2026" in the
language's own form (`getDateLocale`). About eight labels below
(the interval is the number of points by eight, rounded up, less one), "15m" at
the side, dashed lines across, no lines for the axes. Pointing at it shows the
point's `title` and "7 min". Bars: `--accent-light` with round tops of 4px. Line: the same
colour, 2.5px, smooth, and a fill that fades out below (0.32, at 70% 0.1, 0.02).
Colours follow when day and night change while the page is open.

**Own range.** A calendar (`role=dialog`): "Select the first day, then the last
day"; `.stats-calendar-month` between the buttons "Previous month" and "Next
month"; seven `.stats-calendar-weekday`, Sunday first; `button.stats-calendar-day`;
`.stats-calendar-footer` with a clock and the range in words. It opens at the last
day's month with the range marked: `.is-start`, `.is-end`, `.is-in-range` between
them. The first press starts a new range, then pointing shows what it would be, and
the second press uses it, whichever day is earlier, and closes. Days before the
first one with reading (without any: before the range) and after today are
disabled, and so are the buttons to months without a free day.

**One book.** A list (`role=dialog`): "Filter by book"
(`.stats-book-popover-title`), a field `.stats-book-search` with the focus and
"Search {{count}} books", then `button.stats-book-option` (`.is-selected` with a
tick): "All books" always first, then the books with reading time by name, with
their `.stats-book-option-name` and author ("Unknown Author" without one). Typing
filters names, whatever the case; none: `.stats-book-empty` "No results found".
Choosing closes it, and the button shows the name. The book stays chosen when the
range changes. Only the chart follows it.

Both lists close with Escape, a press outside and their button, and stay inside the
window (12px from the edges).

**Best books.** Up to nine by `getBookTotals`, most first, scrolling sideways;
without any the whole card is missing. The cover (`CoverUtil`, as `useCover` in
`libraryTile` does) fills 105 × 150px, cut in the middle; without one a
`BookCover`.

**Activity.** One column a week, Sunday on top, from the Sunday 51 weeks before
this week's to today. A day's `title` is "2026-03-15: 16m". Colour by seconds:
none `--surface-2`; under 300, 900, 1800: `--accent-light` mixed with
`--surface-2` at 25%, 50%, 75%; from 1800 `--accent`. The legend shows these five.
Weekdays: only Monday, Wednesday and Friday are named. Months are named above the
first column and above each column with a 1st.

**Look.** As in the pictures and the `look: stats` steps; cards are `--surface-1`
with a line of `--divider`. Up to 900px wide the four numbers stand two by two.

# Do differently from the old code

Each has a `fix:` step, unless it says otherwise.

1. Everything that can be pressed is a button or a real field, and can be reached
   and used with the keyboard, on touch and with a mouse.
2. Ask AI, pinned, had no cross; a new text wasn't taken over; its window could be
   outside the screen, and couldn't be used on a phone.
3. Choosing the model asked the last message again, and only one entry was there.
   "Add new model" did nothing in the reader.
4. A blank question left it waiting for ever.
5. An answer went to the tab open when it came, and was lost when Ask AI was closed
   meanwhile. It belongs to the tab and book it was asked in, and is stored there
   even when Ask AI, or the book, is closed. Opened again while it is coming,
   Ask AI shows it when it is there.
6. A failure showed several messages, one of them "[object …]". One: "Error
   happened: " and what is known, readable. `chatStream` may be changed for this:
   no message of its own, and it fails with an `Error`. The question stays, and
   the next one can be sent.
7. `$&` and the like in a chapter changed the prompt.
8. The note editor couldn't be left without saving, deleted without asking, and
   changed the colour for new marks (`noteHighlight`). It didn't show the styles
   "Bold" and "Text color".
9. Stats: the first month's name lies on the next one when that starts within two
   columns: it is left out then. West of Greenwich some months stood a week late (use
   `parseDateKey`, not `new Date("2026-03-01")`). A book that is gone from the
   library appeared under its key in the list, and took a place among the best nine.
   Its time still counts in the totals and in the chart of all books. Escape gives
   the focus back to the button.

# At the end

- `compat/ui/run.mjs` and `compat/run.mjs` pass completely; `npx tsc --noEmit`, the
  unit tests (`npx vitest run`) and `npx vite build` too. `compat/README.md` says
  how to run them; without a browser of its own Playwright needs `CHROMIUM_PATH`.
- Look at Ask AI (free, pinned, phone, with a long answer) and the note editor (all
  three types, phone) yourself, day and night.
- What only the old files used is gone: in the store (with handlers and types)
  what nobody reads any more, for example `quoteText`, `highlight`,
  `renderBookFunc` (the font settings call it for nothing), `isNavLocked`,
  `isSettingLocked`, `menuMode`; `createHighlight` and `getIframeDoc` with their
  file and test (`syncNoteToServices` is used by `openReader/annotations.ts`:
  write it anew where it fits, a call of `syncNote` with a `getBook`); rules in
  `theme.css` for their classes; text keys that nothing uses any more, in all 41
  files. Check each by searching for it.
- Commit and push after each of the three parts. Mark phase 5 as done in
  `docs/ROADMAP.md`, with a list of what is where, like phase 4. Delete the
  pictures.
