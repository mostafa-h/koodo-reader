/** Steps that need the real window: file pickers, restores, imports. */
import { join } from "node:path";
import { makeEpub, NOW } from "./library.mjs";

const flow = (name, run, options = {}) => ({ name, flow: run, ...options });
const reset = { reset: true };
const settle = (app, ms = 700) => app.page.waitForTimeout(ms);

/** Runs something in the page that opens a file picker, and answers it. */
const withPicker = async (app, run, files) => {
  const picker = app.page.waitForEvent("filechooser", { timeout: 10000 });
  const answer = app.page.evaluate(run);
  await (await picker).setFiles(files);
  return answer;
};
const restore = (app, files) => withPicker(app, () => window.compat.restore.restore(), files);
const everything = (app) => app.page.evaluate(() => window.compat.everything());
const file = (name, data, type = "application/octet-stream") => ({ name, mimeType: type, buffer: Buffer.from(data) });

const restoreInto = (from) => async (app) => {
  await app.page.evaluate(() => window.compat.wipe());
  const answer = await restore(app, join(app.samples, `backup-${from}.zip`));
  await settle(app, 400);
  return { answer, stamps: await app.page.evaluate(() => window.compat.stamps()), after: await everything(app) };
};

const importNotes = async (app, files) => {
  const result = await withPicker(app, () => window.compat.imp.importNotesData(), files).catch((e) => e.message.split("\n")[0]);
  return { result, toasts: await app.page.evaluate(() => window.compat.toasts()) };
};
const tables = (app) => app.page.evaluate(async () => ({ notes: await window.compat.D.getAllRecords("notes"), words: await window.compat.D.getAllRecords("words"), stamps: window.compat.stamps() }));
const clearNotes = (app) => app.page.evaluate(async () => { const c = window.compat; await c.D.deleteAllRecords("notes"); await c.D.deleteAllRecords("words"); c.stamps(); c.toasts(); });

/** Books added by an import, without what differs on every run. */
const added = async (app, before) => app.page.evaluate(async (known) => {
  const c = window.compat, out = [];
  for (const b of await c.D.getAllRecords("books")) {
    if (known.includes(b.key)) continue;
    const cover = await c.Cover.getCover(b), stored = await c.Book.fetchBook(b.key, b.format.toLowerCase(), true, b.path);
    out.push({ ...b, key: /^\d+$/.test(b.key) ? "digits" : b.key, cover: !!cover, file: await c.hash(stored), recent: c.C.getAllListConfig("recentBooks").indexOf(b.key) });
  }
  return { books: out, stamps: Object.values(c.stamps()), toasts: c.toasts(), hash: location.hash, shelves: Object.fromEntries(Object.entries(c.C.getAllMapConfig("shelfList")).map(([k, v]) => [k, v?.length ?? null])) };
}, before);
const keys = (app) => app.page.evaluate(() => window.compat.D.getAllRecordKeys("books"));
export const importFiles = async (app, files, { hash, wait = 1200 } = {}) => {
  await app.open(hash);
  await settle(app, 300);
  const before = await keys(app);
  await app.page.evaluate(() => { window.compat.stamps(); window.compat.toasts(); });
  await app.page.locator("#import-book-box").first().setInputFiles(files);
  await settle(app, wait);
  return added(app, before);
};
const fromUrl = async (app, address, respond) => {
  await app.open();
  const before = await keys(app);
  await app.page.route("https://books.test/**", respond);
  await app.page.evaluate(() => { window.compat.stamps(); window.compat.toasts(); });
  await app.page.locator(".more-import-option").first().click();
  await app.page.getByText("From URL", { exact: true }).click();
  await app.page.locator(".vex input").first().fill(address);
  await app.page.locator(".vex button").first().click();
  await settle(app, 1500);
  await app.page.unroute("https://books.test/**");
  return added(app, before);
};
const CORS = { "access-control-allow-origin": "*", "access-control-expose-headers": "*" };

export const flowSteps = [
  flow("restore a backup made without a folder", restoreInto("browser")),
  flow("restore a backup made from a folder", restoreInto("folder")),
  flow("restore into a library that has other things", async (app) => {
    await app.page.evaluate(async () => {
      const c = window.compat;
      await c.D.deleteRecord("1710000000002", "notes");
      await c.D.updateRecord({ ...c.copy(c.lib.notes[0]), notes: "Changed later" }, "notes");
      await c.D.saveRecord({ ...c.copy(c.lib.notes[0]), key: "1799999999999", notes: "Only here" }, "notes");
      c.C.setItem("allowScriptBooks", '["mine"]');
      c.C.setItem("notInBackup", "stays");
    });
    const answer = await restore(app, join(app.samples, "backup-browser.zip"));
    return { answer, notes: await app.page.evaluate(async () => (await window.compat.D.getAllRecords("notes")).map((n) => [n.key, n.notes])), kept: await app.page.evaluate(() => [localStorage.getItem("allowScriptBooks"), localStorage.getItem("notInBackup")]) };
  }, reset),
  flow("restore something that isn't a backup", async (app) => {
    const before = await everything(app);
    const answers = [await restore(app, file("x.zip", "not a zip")), await restore(app, file("empty.zip", await (async () => { const Z = (await import("jszip")).default, z = new Z(); z.file("a.txt", "a"); return z.generateAsync({ type: "nodebuffer" }); })()))];
    const after = await everything(app);
    return { answers, same: JSON.stringify(before) === JSON.stringify(after) };
  }, reset),

  flow("import notes: exported files come back the same", async (app) => {
    const out = {};
    for (const format of ["csv", "json"]) {
      const files = [];
      for (const [kind, call] of [["note", "exportNotes"], ["highlight", "exportHighlights"], ["word", "exportDictionaryHistory"]]) {
        await app.page.evaluate(({ call, kind, format }) => { const c = window.compat, known = (r) => c.lib.books.some((b) => b.key === r.bookKey); const list = kind === "word" ? c.lib.words : c.lib.notes.filter((n) => (kind === "note" ? n.notes : !n.notes)); return c.exp[call](c.copy(list.filter(known).filter((r) => r.bookKey === c.lib.books[0].key)), c.copy(c.lib.books), format); }, { call, kind, format });
        files.push(file(`${kind}.${format}`, (await app.saved()).data));
      }
      await clearNotes(app);
      out[format] = [await importNotes(app, files), await tables(app), await importNotes(app, files)];
      await app.page.evaluate(() => window.compat.seed());
    }
    return out;
  }, reset),
  flow("import notes: other shapes", async (app) => {
    await clearNotes(app);
    const key = app.lib.books[0].key, md5 = app.lib.books[2].md5;
    const rows = [
      { key: 5, bookKey: "elsewhere", bookMd5: md5, bookName: "x", text: "By checksum", date: "2024-2-3 extra", color: "#fff", tag: "a, b ,,c" },
      { key: "6", bookKey: key, notes: "Typed note", text: "", date: { year: "2020", month: "5", day: "6" }, color: "wavy-#123456", tag: ["x", " ", 7], type: "html", chapterIndex: "4", percentage: 0.5 },
      { key: "7", bookKey: key, word: "found", date: "nonsense" },
      { key: "8", bookKey: key, text: "x", styleType: "underline", color: "#abcdef", type: "strange", exportType: "highlight" },
    ];
    return [await importNotes(app, file("a.json", JSON.stringify(rows))), await tables(app)];
  }, reset),
  flow("import notes: files that can't be used", async (app) => {
    await clearNotes(app);
    const out = {}, key = app.lib.books[0].key;
    for (const [name, text] of [["a.json", "{"], ["b.json", "{}"], ["c.json", "[]"], ["d.json", "[1]"], ["e.csv", "a,b\n1,2"], ["f.csv", "key,text"], ["g.txt", "key,text\n1,2"], ["h.json", `[{"key":"1","bookKey":"${key}"}]`], ["i.json", `[{"text":"no key","bookKey":"${key}"}]`]]) out[name] = await importNotes(app, file(name, text));
    out.oneBadFile = await importNotes(app, [file("ok.json", `[{"key":"1","text":"t","bookKey":"${key}"}]`), file("bad.json", "[")]);
    out.tables = await tables(app);
    return out;
  }, reset),
  flow("import notes: the book is not in the library", async (app) => {
    await clearNotes(app);
    const picker = app.page.waitForEvent("filechooser"), answer = app.page.evaluate(() => window.compat.imp.importNotesData());
    await (await picker).setFiles(file("a.json", JSON.stringify([{ key: "1", text: "t", bookKey: "x", bookName: "Lost One" }, { key: "2", text: "t", bookKey: "y" }, { key: "3", text: "t", bookKey: app.lib.books[0].key }])));
    const box = app.page.locator(".vex-dialog-message");
    await box.waitFor();
    const text = await box.innerText();
    await app.page.locator(".vex button").first().click();
    return { text, answer: await answer, tables: await tables(app) };
  }, reset),

  flow("import books: several files", async (app) => importFiles(app, [file("My Book.v2.epub", await makeEpub("Fresh Title", "New Writer", "Hello.")), file("notes on things.TXT", "Chapter 1\n\nSome new text.\n"), file("page.html", "<html><head><title>A Page</title></head><body><p>Hi</p></body></html>"), file("readme.md", "# Read me\n\nText.")], { wait: 2500 }), reset),
  flow("import books: the same file again", async (app) => importFiles(app, file("other name.epub", Buffer.from(app.lib.files[app.lib.books[0].key], "base64"))), reset),
  flow("import books: one that is in the trash", async (app) => importFiles(app, file("again.txt", Buffer.from(app.lib.files[app.lib.books[3].key], "base64"))), reset),
  flow("import books: a broken file", async (app) => importFiles(app, file("broken.epub", "nope")), reset),
  flow("import books: a type the app can't read", async (app) => importFiles(app, file("old.umd", "xx")), reset),
  flow("import books: while looking at a shelf", async (app) => {
    await app.open();
    await settle(app, 800);
    await app.page.evaluate(() => { const s = window.compat.store.getState(); s.handleMode("shelf"); s.handleShelf("To read"); window.compat.stamps(); });
    await settle(app, 400);
    const before = await keys(app);
    await app.page.locator("#import-book-box").first().setInputFiles(file("shelved.txt", "Shelved text.\n"));
    await settle(app, 1200);
    return added(app, before);
  }, reset),
  flow("import books: from a folder", async (app) => {
    await app.open();
    const before = await keys(app);
    await app.page.evaluate(() => { window.compat.stamps(); window.compat.toasts(); });
    await app.page.locator(".more-import-option").first().click();
    // The folder picker only takes real folders, so its files are handed over directly.
    await app.page.locator(".more-options-dropdown input[type=file]").evaluate((input) => {
      const d = new DataTransfer(); d.items.add(new File(["In a folder.\n"], "inside.txt")); d.items.add(new File(["x"], "photo.jpg"));
      input.removeAttribute("webkitdirectory"); input.files = d.files; input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle(app, 1200);
    return { ...(await added(app, before)), menu: await app.page.locator(".more-options-dropdown").count() };
  }, reset),
  flow("import books: dropped on the button", async (app) => {
    await app.open();
    const before = await keys(app);
    await app.page.evaluate(() => { window.compat.stamps(); window.compat.toasts(); });
    const data = await app.page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(["Dropped text.\n"], "dropped.txt", { type: "text/plain" })); return d; });
    for (const type of ["dragenter", "dragover", "drop"]) await app.page.locator(".import-from-local").first().dispatchEvent(type, { dataTransfer: data });
    await settle(app, 1500);
    return added(app, before);
  }, reset),
  flow("import books: the menu", async (app) => {
    await app.open();
    await app.page.locator(".more-import-option").first().click();
    const items = await app.page.locator(".more-option-item").allInnerTexts();
    await app.page.getByText("From OPDS", { exact: true }).click();
    await settle(app, 300);
    return { items, hash: await app.page.evaluate(() => location.hash) };
  }, reset),
  flow("import books: a book file from an address", async (app) => fromUrl(app, " https://books.test/get/Web%20Book.epub?x=1 ", async (r) => r.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/epub+zip" }, body: await makeEpub("From The Web", "Web Writer", "Web words.") })), reset),
  flow("import books: an article from an address", async (app) => fromUrl(app, "https://books.test/news/story", (r) => r.request().url().endsWith(".png")
    ? r.fulfill({ status: 200, headers: { ...CORS, "content-type": "image/png" }, body: Buffer.from(app.lib.images.png.split(",")[1], "base64") })
    : r.fulfill({ status: 200, headers: { ...CORS, "content-type": "text/html; charset=utf-8" }, body: `<html><head><title>Big &amp; Small: News</title></head><body><nav>Menu</nav><article><h1>Big &amp; Small: News</h1>${"<p>This is a long enough paragraph of the article, with commas, so that it counts as the main text of the page, again and again.</p>".repeat(6)}<p><img src="/pic.png"><a href="../more">More</a><script>window.x=1</script></p></article></body></html>` })), reset),
  flow("import books: addresses that don't work", async (app) => ({
    notWeb: await fromUrl(app, "ftp://books.test/a.epub", (r) => r.abort()),
    missing: await fromUrl(app, "https://books.test/a.epub", (r) => r.fulfill({ status: 404, headers: CORS, body: "" })),
    picture: await fromUrl(app, "https://books.test/pic", (r) => r.fulfill({ status: 200, headers: { ...CORS, "content-type": "image/png" }, body: "x" })),
  }), reset),
  flow("the clock is back", async (app) => { await app.page.clock.setFixedTime(NOW); return app.page.evaluate(() => Date.now()); }),
];
