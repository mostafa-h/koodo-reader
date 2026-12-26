# Phase 6: the translations

ebuck readeer is an app for ebooks: a library, a reader and a reading journal. Its texts are in
`src/assets/locales/`, one file for each language. All files except `en.json` are written again
from the English texts.

## Rules

1. **Never open the old files** (`src/assets/locales/*.json` except `en.json`, of any language), in the
   working tree, in git history or on GitHub, nor Koodo Reader's own. Before writing a language, `git rm` its file.
2. `en.json` is the source. The key is the English text; where the value differs, **the value** is what is
   shown and translated. Where a short text can mean several things, look up where it is used
   (`git grep -n '"Text"' -- src ':!src/assets'`): "Read" may be a list of read books or an action,
   "Copy", "Style", "Match" and so on.
3. Write what a native speaker would expect in an app of today: short, natural and friendly, buttons as
   the system's own apps name them, not word for word. One word for one thing throughout: shelf, collection,
   highlight, note, bookmark, tag, trash, library, wishlist, reading goal. Address the user as apps in that language do.
   Names stay: ebuck readeer, WebDAV, OPDS, Readwise, Anki and so on.
4. Marks such as `{{count}}` stay exactly as they are, once each.
5. Numbers: where English has a form ending in `_one` (or only `_one` and `_other`), the language gets each form of
   `Intl.PluralRules` ("{{count}} books_few") and, if English has it, the plain key as the general one. In Russian,
   Czech and Arabic that is several. With a count of one, two or zero the number may be a word.
6. The same keys as `en.json`, in the same order, two spaces, in UTF-8, with a line break at the end. Texts are written
   by you, not by a service or a dictionary file. Every text is translated, except those that are the same in that language.
7. Arabic and Persian: the app isn't mirrored; write normal texts, without marks for direction unless a text would be
   read wrongly.
8. Don't change anything else in the repository. If an English text is unclear or wrong, say so in the report.

`npx vitest run src/assets/locales.test.ts` checks that all is there. Afterwards read each file once from
top to bottom against the English one: meaning, the same words for the same things, typing mistakes.
