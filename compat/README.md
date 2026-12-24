# Comparison tests

These compare the files-and-data code with what it did before it was
rewritten (see `docs/rewrite/phase-2-files-and-data.md`). They fill the app
with a small made-up library, use it in a real browser, once with the library
inside the app and once with a library folder, and compare the results with
`expected/`.

Start the app, then run the tests in another terminal:

```bash
yarn start --port 3000 --host 127.0.0.1
```

```bash
node compat/run.mjs
```

It takes about a minute. Restart the app after changing files it has loaded.

| Option | Meaning |
| --- | --- |
| `--only=text` | only steps with this text in their name |
| `--mode=browser` or `--mode=folder` | only one of the two |
| `--times` | how long each step takes |
| `--samples=folder` | use other backups than the ones in `samples/` |
| `--url=address` | where the app runs |

If Playwright has no browser of its own, set `CHROMIUM_PATH`.

- `library.mjs`: the made-up library.
- `steps.mjs`, `flows.mjs`: what is compared.
- `fixes.mjs`: what the old code did wrong; checked by itself.
- `where.mjs`: where the tested code is.
- `samples/`: backups made by the old code. **Don't make them again**: they
  prove that old backups still open.
- `expected/`: what the old code did. `--write` replaces these and the
  samples. That was only right as long as the old code was there.

## The library's pages

`compat/ui/` does the same for the library's pages (see
`docs/rewrite/phase-3-library.md`), with a larger made-up library:

```bash
node compat/ui/run.mjs
```

It takes about a minute and a half and has the options `--only`, `--times` and
`--url` from above, and:

| Option | Meaning |
| --- | --- |
| `--part=1/3` | only a third of the steps |
| `--workers=4` | how many browsers at the same time |
| `--show` | print what each step found |

- `steps.mjs`: what the pages do.
- `looks.mjs`: sizes, places and colours of the parts that keep their look. A
  difference of 2px is fine.
- `fixes.mjs`: what the old pages did wrong; the old ones failed all of these.
- `settings.mjs`, `dialogs.mjs`, `dialogFixes.mjs`: the same for the settings
  window, menus and dialogs
  (`docs/rewrite/phase-4-settings-and-dialogs.md`).
- `reader.mjs`: settings that must work in the reader.
- `stats.mjs`, `popups.mjs`: Reading Stats, Ask AI and the note editor
  (`docs/rewrite/phase-5-popups-and-stats.md`).
- `expected.json`: what the old pages did. Don't write it again.
