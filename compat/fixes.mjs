/**
 * Things the old code got wrong and the new code must get right. These have
 * no saved result: each has its own check, and the old code fails them.
 */
import { importFiles } from "./flows.mjs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const same = (want) => (got) => (JSON.stringify(got) === JSON.stringify(want) ? "" : `expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
const fix = (name, run, check, options = {}) => ({ name: `fix: ${name}`, run, check, reset: true, ...options });
const flow = (name, run, check, options = {}) => ({ name: `fix: ${name}`, flow: run, check, reset: true, ...options });

export const fixSteps = [
  flow("a restore brings back backgrounds and fonts", async (app) => {
    await app.page.evaluate(() => window.compat.backup.backup());
    const path = join(tmpdir(), `compat-media-${app.mode}.zip`);
    writeFileSync(path, (await app.saved()).data);
    await app.page.evaluate(() => window.compat.wipe());
    const picker = app.page.waitForEvent("filechooser"), done = app.page.evaluate(() => window.compat.restore.restore());
    await (await picker).setFiles(path);
    await done;
    return app.page.evaluate(async () => { const c = window.compat; return [(await c.Bg.loadImage("bg1", "png")) === c.lib.images.png, !!(await c.Font.loadFontArrayBuffer("My_Font", "ttf"))]; });
  }, same([true, true])),
  flow("a CSV cell that starts with a quote comes back the same", async (app) => {
    await app.page.evaluate(() => { const c = window.compat; return c.exp.exportNotes([{ ...c.copy(c.lib.notes[0]), notes: '"Hi" and bye', chapter: '"A" B' }], c.copy(c.lib.books), "csv"); });
    const data = (await app.saved()).data;
    await app.page.evaluate(() => window.compat.D.deleteAllRecords("notes"));
    const picker = app.page.waitForEvent("filechooser"), done = app.page.evaluate(() => window.compat.imp.importNotesData());
    await (await picker).setFiles({ name: "n.csv", mimeType: "text/csv", buffer: data });
    await done;
    return app.page.evaluate(async () => (await window.compat.D.getAllRecords("notes")).map((n) => [n.notes, n.chapter]));
  }, same([['"Hi" and bye', '"A" B']])),
  fix("a cover belongs to one book, not to every book whose key starts the same", async (c) => {
    const L = c.local.LocalFileManager;
    await L.saveFile("123456.png", c.bytes(c.lib.images.png.split(",")[1]).buffer, "cover");
    const book = { ...c.copy(c.lib.books[0]), key: "123", cover: "" };
    const seen = await c.Cover.getCover(book);
    await c.Cover.deleteCover("123");
    return [seen, await L.fileExists("123456.png", "cover")];
  }, same(["", true]), { modes: ["folder"] }),
  fix("a save that didn't reach the folder is reported, and not marked for sync", async (c) => {
    const real = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException("disk full", "QuotaExceededError"); };
    const said = await c.D.saveRecord({ ...c.copy(c.lib.notes[0]), key: "n-lost" }, "notes").then(() => "went through", () => "refused");
    FileSystemFileHandle.prototype.createWritable = real;
    return [said, c.stamps()];
  }, same(["refused", {}]), { modes: ["folder"] }),
  fix("deleting a book's notes never deletes a table that couldn't be read", async (c) => {
    const real = FileSystemFileHandle.prototype.getFile;
    FileSystemFileHandle.prototype.getFile = async () => { throw new DOMException("busy", "NotReadableError"); };
    const said = await c.D.deleteRecordsByBookKey(c.lib.books[0].key, "notes").then(() => "went through", () => "refused");
    FileSystemFileHandle.prototype.getFile = real;
    return [said, (await c.D.getAllRecords("notes")).length, c.stamps()];
  }, same(["refused", 8, {}]), { modes: ["folder"] }),
  flow("a folder that can't be opened for a moment never costs records in a restore", async (app) => {
    // Only the newest note is not in the backup.
    await app.page.evaluate(() => { const c = window.compat; return c.D.saveRecord({ ...c.copy(c.lib.notes[0]), key: "n-only-here" }, "notes"); });
    const lost = [];
    // One look into the folder fails, a different one in each restore.
    for (const at of [1, 2, 4, 6, 7, 8, 9, 10, 12]) {
      await app.page.evaluate((at) => {
        const real = FileSystemDirectoryHandle.prototype.entries;
        let looks = 0;
        window.blinked = false;
        FileSystemDirectoryHandle.prototype.entries = function () { if (++looks === at) { window.blinked = true; throw new DOMException("busy", "NotReadableError"); } return real.call(this); };
        window.unblink = () => { FileSystemDirectoryHandle.prototype.entries = real; };
      }, at);
      const picker = app.page.waitForEvent("filechooser"), done = app.page.evaluate(() => window.compat.restore.restore());
      await (await picker).setFiles(join(app.samples, "backup-folder.zip"));
      await done;
      const kept = await app.page.evaluate(async () => { window.unblink(); return window.blinked && (await window.compat.D.getAllRecords("notes")).some((n) => n.key === "n-only-here"); });
      if (!kept) lost.push(at);
    }
    return lost;
  }, same([]), { modes: ["folder"] }),
  flow("tags can't put markup into an exported page", async (app) => {
    await app.page.evaluate(() => { const c = window.compat; return c.exp.exportNotes([{ ...c.copy(c.lib.notes[0]), tag: ["<img src=x>"] }], c.copy(c.lib.books), "html"); });
    return (await app.saved()).data.toString().includes("<img");
  }, same(false)),
  fix("moving into a folder takes backgrounds and fonts along", async (c) => {
    await c.local.LocalFileManager.requestDirectoryAccess();
    await c.local.exportToLocalFile();
    return Object.keys(await c.folder()).filter((k) => /^(font|background)\//.test(k));
  }, same(["background/bg1.png", "font/My_Font.ttf"]), { modes: ["browser"] }),
  flow("covers of Wishlist and Read entries are kept, and go into backups and folders", async (app) => {
    const { page } = app, address = "https://books.test/cover.png", picture = Buffer.concat([Buffer.from(app.lib.images.png.split(",")[1], "base64"), Buffer.alloc(600)]);
    let asked = 0;
    await page.route("https://books.test/**", (r) => { asked++; return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "image/png" }, body: picture }); });
    await app.open("#/manager/wishlist");
    await page.evaluate(async (cover) => { const { saveCatalogBook } = await import("/src/utils/catalog/catalogStore.ts"); saveCatalogBook({ id: "cat-test", title: "Kept", author: "", copies: [], source: "manual", status: "want", cover }); }, address);
    const kept = () => page.evaluate(async (url) => (await (await import("/src/utils/catalog/keptCovers.ts")).loadKeptCover(url)).length, address);
    for (let i = 0; i < 40 && !(await kept()); i++) await page.waitForTimeout(100);
    const out = { downloaded: (await kept()) > 0 };
    // Shown from the copy, with nothing asked of the site.
    await page.unroute("https://books.test/**");
    await page.route("https://books.test/**", (r) => { asked = "again"; return r.abort(); });
    await app.open("#/manager/wishlist");
    await page.locator(".reading-card img").first().waitFor();
    out.shown = (await page.locator(".reading-card img").first().getAttribute("src")).slice(0, 15);
    out.address = await page.evaluate(() => JSON.parse(localStorage.catalogBooks)["cat-test"].cover);
    await page.evaluate(() => window.compat.backup.backup());
    const path = join(tmpdir(), `compat-kept-${app.mode}.zip`);
    writeFileSync(path, (await app.saved()).data);
    await page.evaluate(() => window.compat.wipe());
    const wiped = await kept(), picker = page.waitForEvent("filechooser"), done = page.evaluate(() => window.compat.restore.restore());
    await (await picker).setFiles(path);
    await done;
    out.restored = wiped === 0 && (await kept()) > 0;
    if (app.mode === "browser") out.folder = await page.evaluate(async () => { const c = window.compat; await c.local.LocalFileManager.requestDirectoryAccess(); await c.local.exportToLocalFile(); return Object.keys(await c.folder()).filter((k) => k.startsWith("catalog/")).length; });
    else out.folder = await page.evaluate(async () => Object.keys(await window.compat.folder()).filter((k) => k.startsWith("catalog/")).length);
    // Goes with its entry.
    await page.evaluate(async () => { (await import("/src/utils/catalog/catalogStore.ts")).removeCatalogBook("cat-test"); });
    await page.waitForTimeout(400);
    out.removed = (await kept()) === 0;
    await page.unroute("https://books.test/**");
    return { ...out, askedAgain: asked === "again" };
  }, same({ downloaded: true, shown: "data:image/png;", address: "https://books.test/cover.png", restored: true, folder: 1, removed: true, askedAgain: false })),
  flow("books that would get the same key all stay in the library", async (app) => {
    await app.open();
    await app.page.evaluate(() => {
      // The clock stands still here; these numbers give every key the same end.
      const real = Math.random;
      let n = 0;
      Math.random = () => 0.5 + ++n * 1e-7;
      window.realRandom = () => { Math.random = real; };
    });
    await app.page.locator("#import-book-box").first().setInputFiles(["one", "two", "three"].map((name) => ({ name: `${name}.txt`, mimeType: "text/plain", buffer: Buffer.from(`The book ${name}.\n`) })));
    await app.page.waitForTimeout(1500);
    return app.page.evaluate(async () => {
      const c = window.compat, out = [];
      window.realRandom();
      for (const b of await c.D.getAllRecords("books")) if (/^(one|two|three)$/.test(b.name)) out.push([b.name, new TextDecoder().decode(await c.Book.fetchBook(b.key, "txt")).trim()]);
      return out;
    });
  }, same([["one", "The book one."], ["two", "The book two."], ["three", "The book three."]])),
  flow("old desktop settings can't make an import lose the book's file", async (app) => {
    await app.page.evaluate(() => { for (const k of ["isImportPath", "isPreventAdd"]) window.compat.C.setReaderConfig(k, "yes"); });
    const { books } = await importFiles(app, { name: "kept.txt", mimeType: "text/plain", buffer: Buffer.from("Kept text.\n") });
    return books.map((b) => !!b.file);
  }, same([true])),
];
