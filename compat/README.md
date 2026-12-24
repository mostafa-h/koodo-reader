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
