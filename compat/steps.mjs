/**
 * What the app has to do, one small step at a time. Each step runs in the
 * app's page; what it returns is compared with expected/<mode>.json.
 * `reset: true` puts the made-up library back first.
 */
const step = (name, run, options = {}) => ({ name, run, ...options });
const reset = { reset: true };

export const storageSteps = [
  step("library after saving", (c) => c.everything(), reset),
  step("raw tables", async (c) => {
    const out = {};
    for (const t of ["books", "notes", "bookmarks", "words", "plugins"]) out[t] = await c.table(t);
    if (c.mode === "browser") for (const b of out.books) b.cover = b.cover.slice(0, 40);
    return out;
  }),
  step("database file of each table", async (c) => {
    const out = {};
    for (const t of ["books", "notes", "bookmarks", "words", "plugins"]) out[t] = await c.rows(await c.D.getDbBuffer(t));
    return out;
  }),
  step("covers are still there after making a database file", async (c) => (await c.D.getAllRecords("books")).map((b) => !!b.cover)),
  step("empty tables", async (c) => {
    await c.wipe();
    return [await c.D.getAllRecords("books"), await c.D.getRecord("x", "notes"), await c.D.getAllRecordKeys("words"), await c.table("books"), c.stamps()];
  }),
  step("save a new record", async (c) => {
    await c.D.saveRecord({ ...c.copy(c.lib.notes[0]), key: "n-new" }, "notes");
    return [await c.D.getAllRecordKeys("notes"), c.stamps()];
  }, reset),
  step("save over an existing record keeps its place", async (c) => {
    await c.D.saveRecord({ ...c.copy(c.lib.notes[1]), text: "Changed" }, "notes");
    return [(await c.D.getAllRecords("notes")).map((n) => n.key + n.text), c.stamps()];
  }, reset),
  step("save without marking for sync", async (c) => {
    await c.D.saveRecord({ ...c.copy(c.lib.notes[0]), key: "n-quiet" }, "notes", false);
    return [(await c.D.getAllRecordKeys("notes")).length, c.stamps()];
  }, reset),
  step("save the first record of a table", async (c) => {
    await c.wipe();
    await c.D.saveRecord(c.copy(c.lib.bookmarks[0]), "bookmarks");
    return [await c.table("bookmarks"), c.stamps()];
  }),
  step("update a record", async (c) => {
    await c.D.updateRecord({ ...c.copy(c.lib.bookmarks[1]), label: "New label" }, "bookmarks");
    return [await c.D.getAllRecords("bookmarks"), c.stamps()];
  }, reset),
  step("update a record that isn't there", async (c) => {
    await c.D.updateRecord({ ...c.copy(c.lib.bookmarks[1]), key: "none" }, "bookmarks");
    return [await c.D.getAllRecordKeys("bookmarks"), c.stamps()];
  }, reset),
  step("delete one record", async (c) => {
    await c.D.deleteRecord("1710000000002", "notes");
    return [await c.D.getAllRecordKeys("notes"), c.stamps()];
  }, reset),
  step("delete without marking for sync", async (c) => {
    await c.D.deleteRecord("1710000000002", "notes", false);
    return [(await c.D.getAllRecordKeys("notes")).length, c.stamps()];
  }, reset),
  step("delete the last records", async (c) => {
    await c.D.deleteRecord("1730000000001", "words");
    const one = c.stamps();
    await c.D.deleteRecord("1730000000002", "words");
    return [one, c.stamps(), await c.table("words"), await c.D.getAllRecords("words")];
  }, reset),
  step("delete all notes of a book", async (c) => {
    await c.D.deleteRecordsByBookKey(c.lib.books[0].key, "notes");
    return [await c.D.getAllRecordKeys("notes"), c.stamps()];
  }, reset),
  step("delete all bookmarks, book by book", async (c) => {
    for (const b of c.lib.books) await c.D.deleteRecordsByBookKey(b.key, "bookmarks");
    return [await c.table("bookmarks"), c.stamps()];
  }, reset),
  step("save a whole table", async (c) => {
    await c.D.saveAllRecords(c.copy(c.lib.words).reverse(), "words");
    const marked = c.stamps();
    await c.D.saveAllRecords(c.copy(c.lib.words).slice(0, 1), "words", false);
    return [marked, c.stamps(), await c.D.getAllRecordKeys("words")];
  }, reset),
  step("find records", async (c) => {
    const [a, b, d] = c.lib.books.map((x) => x.key), k = (l) => l.map((r) => r.key);
    return {
      one: (await c.D.getRecord(b, "books")).name,
      none: await c.D.getRecord("nope", "books"),
      ofBook: k(await c.D.getRecordsByBookKey(a, "notes")),
      ofBooks: k(await c.D.getRecordsByBookKeys([d, a], "notes")),
      byKeys: k(await c.D.getRecordsByKeys([d, "nope", a, d, b], "books")),
    };
  }, reset),
  step("a broken database file is not overwritten", async (c) => {
    const dir = await (await c.root()).getDirectoryHandle("config"), h = await dir.getFileHandle("notes.db", { create: true });
    const w = await h.createWritable();
    await w.write("this is not a database file");
    await w.close();
    const tried = [];
    for (const go of [() => c.D.saveRecord(c.copy(c.lib.notes[0]), "notes"), () => c.D.deleteRecord("x", "notes"), () => c.D.updateRecord(c.copy(c.lib.notes[0]), "notes")])
      tried.push(await go().then(() => "went through", () => "refused"));
    return [tried, await (await h.getFile()).text(), c.stamps()];
  }, { ...reset, modes: ["folder"] }),
  step("no folder access: nothing is read, changes are refused", async (c) => {
    await c.local.LocalFileManager.clearStoredAccess();
    const read = await c.D.getAllRecords("books");
    const save = await c.D.saveRecord(c.copy(c.lib.books[0]), "books").then(() => "went through", () => "refused");
    const status = await c.local.LocalFileManager.getPermissionStatus();
    await c.local.LocalFileManager.requestDirectoryAccess();
    return [read, save, status, await c.local.LocalFileManager.getPermissionStatus(), await c.D.getAllRecordKeys("books")];
  }, { ...reset, modes: ["folder"] }),
  step("files in the library folder", async (c) => {
    const L = c.local.LocalFileManager, out = {};
    out.saved = await L.saveFile("a.txt", "hello", "one/two");
    out.exists = [await L.fileExists("a.txt", "one/two"), await L.fileExists("b.txt", "one/two"), await L.fileExists("a.txt", "none")];
    out.read = new TextDecoder().decode(await L.readFile("a.txt", "/one/two/"));
    out.missing = [await L.readFile("b.txt", "one"), await L.readFile("b.txt", "none")];
    out.list = [await L.listFiles("one/two"), await L.listFiles("one"), await L.listFiles("none")];
    out.top = [await L.saveFile("top.txt", new TextEncoder().encode("x").buffer), await L.listFiles()];
    out.deleted = [await L.deleteFile("a.txt", "one/two"), await L.deleteFile("a.txt", "one/two"), await L.listFiles("one/two")];
    out.database = [(await L.readDatabase("books.db")).byteLength > 0, await L.readDatabase("none.db")];
    return out;
  }, { ...reset, modes: ["folder"] }),
  step("stored secrets", async (c) => {
    const none = await c.T.getToken("a");
    await c.T.setToken("a", "secret 书");
    await c.T.setToken("b", "two");
    const raw = localStorage.getItem("encryptedToken");
    const out = [none, await c.T.getToken("a"), raw];
    await c.T.deleteToken("a");
    return [...out, await c.T.getToken("a"), await c.T.getToken("b")];
  }, reset),
  step("secrets written by an earlier version", async (c) => {
    // {"old":"value"} for this fingerprint, written by the version of December 2026.
    localStorage.setItem("encryptedToken", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.IntcIm9sZFwiOlwidmFsdWVcIn0i." + (await c.sign("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.IntcIm9sZFwiOlwidmFsdWVcIn0i")));
    return c.T.getToken("old");
  }, reset),
  step("move the library into a folder", async (c) => {
    await c.local.LocalFileManager.requestDirectoryAccess();
    await c.local.exportToLocalFile();
    const files = await c.folder(await c.root());
    c.C.setItem("isUseLocal", "yes");
    const read = (await c.D.getAllRecords("books")).map((b) => [b.key, b.name, b.cover]);
    const cover = !!(await c.Cover.getCover(c.lib.books[0]));
    c.C.setItem("isUseLocal", "no");
    return { files: Object.fromEntries(Object.entries(files).filter(([k]) => !/^(font|background)\//.test(k))), read, cover };
  }, { ...reset, modes: ["browser"] }),
];

export const bookSteps = [
  step("books: files", async (c) => {
    const [a, , , , lost] = c.lib.books, B = c.Book;
    const there = [await B.isBookExist(a.key, "epub", a.path), await B.isBookExist(lost.key, "cbr", lost.path), await B.isBookOffline(a.key), await B.isBookOffline(lost.key), await B.isBookOffline("no-record")];
    const all = []; for (const p of B.fetchAllBooks(c.lib.books.slice(0, 2))) all.push(await c.hash(await p));
    const missing = await B.fetchBook(lost.key, "cbr", true, lost.path);
    await B.deleteBook(a.key, "epub");
    return { there, all, missing, after: await B.isBookExist(a.key, "epub", a.path) };
  }, reset),
  step("books: sort, find, names", async (c) => {
    const out = {}, B = c.Book, ks = (l) => l.map((x) => x.key);
    for (const f of ["name", "author", "key", "size", "page"]) for (const o of ["ASC", "DESC"]) out[`${f} ${o}`] = ks(await B.getBookKeysWithSort(f, o));
    for (const w of ["CHAPTER", "ruiz", "书", "0010", "nothing"]) out[`find ${w}`] = ks(await B.searchBooksByKeyword(w));
    out.names = [await B.getBookNamesMapByKeys([]), await B.getBookNamesMapByKeys([c.lib.books[1].key, "nope"])];
    out.md5 = [(await B.getBookByMd5(c.lib.books[2].md5)).key, await B.getBookByMd5("x")];
    return out;
  }, reset),
  step("covers", async (c) => {
    const V = c.Cover, out = {};
    out.exist = []; for (const b of await c.D.getAllRecords("books")) out.exist.push(await V.isCoverExist(b));
    out.noBook = await V.isCoverExist(null);
    out.types = [c.lib.images.png, c.lib.images.gif, "data:image/jpg;base64,AAAA", c.lib.images.png.split(",")[1], c.lib.images.jpeg.split(",")[1]].map((x) => V.base64ToFileType(x));
    const j = await V.convertCoverBase64("data:image/jpg;base64,AAAA");
    out.jpg = [j.extension, await c.hash(j.arrayBuffer)];
    const url = URL.createObjectURL(new Blob([c.bytes(c.lib.images.gif.split(",")[1])], { type: "image/gif" }));
    const g = await V.convertCoverBase64(url);
    out.blob = [g.extension, await c.hash(g.arrayBuffer), await V.blobToBase64(await (await fetch(url)).blob())];
    await V.saveCover(`${c.lib.books[1].key}.gif`, c.lib.images.gif);
    out.saved = !!(await c.D.getRecord(c.lib.books[1].key, "books")).cover;
    await V.deleteCover(c.lib.books[0].key);
    out.deleted = [await V.getCover({ ...c.lib.books[0], cover: "" })];
    return out;
  }, reset),
  step("open a book", async (c) => {
    const opened = [], real = window.open; window.open = (u) => (opened.push(u.replace(location.origin, "")), null);
    for (const b of [c.lib.books[0], c.lib.books[4], { ...c.lib.books[0], key: "missing" }]) await c.Book.redirectBook(b);
    await new Promise((r) => setTimeout(r, 400));
    window.open = real;
    return { opened, toasts: c.toasts() };
  }, reset),
  step("backgrounds", async (c) => {
    const G = c.Bg, out = {};
    out.first = [G.getImageIds(), G.getImageMeta("bg1"), G.getImageMeta("none"), (await G.loadImage("bg1", "png")) === c.lib.images.png, await G.loadImage("none", "png")];
    await G.saveImage("bg2", c.lib.images.jpeg);
    out.jpeg = [await G.loadImage("bg2", "jpg"), G.convertDataUrl(c.lib.images.jpeg).extension];
    out.colors = await G.analyzeImageColors((() => { const k = document.createElement("canvas"); k.width = k.height = 40; const x = k.getContext("2d"); x.fillStyle = "#203040"; x.fillRect(0, 0, 40, 40); x.fillStyle = "#e0c080"; x.fillRect(0, 0, 10, 40); return k.toDataURL(); })());
    out.badImage = await G.analyzeImageColors("data:image/png;base64,AAAA");
    await G.deleteImage("bg1"); G.deleteImageMeta("bg1"); G.removeImageId("bg1");
    out.gone = [G.getImageIds(), G.getImageMeta("bg1"), await G.loadImage("bg1", "png")];
    return out;
  }, reset),
  step("fonts", async (c) => {
    const F = c.Font, out = {};
    out.names = ["My Font-Bold.v2.ttf", "plain", "a.b.OTF"].map((n) => [F.normalizeFontName(n), F.getFontExtension(n)]);
    out.valid = ["ttf", "OTF", "woff", "woff2", "zip"].map((x) => F.isValidFontExtension(x));
    out.broken = await F.isValidFont(c.bytes(c.lib.font).buffer);
    out.first = [F.getFontIds(), F.getFontMeta("My_Font"), F.getInstalledFonts(), await c.hash(await F.loadFontArrayBuffer("My_Font")), await F.loadFontArrayBuffer("none")];
    out.custom = ["My_Font", "Built-in font", "", '"Arial", "x"', "Other"].map((v) => F.isCustomFont(v));
    out.url = [(await F.getFontUrl("My_Font")).slice(0, 5), await F.getFontUrl("none")];
    for (const k of ["fontFamily", "subFontFamily", "systemFont"]) c.C.setReaderConfig(k, k === "systemFont" ? "Other" : "My_Font");
    F.clearFontReferences("My_Font");
    out.refs = ["fontFamily", "subFontFamily", "systemFont"].map((k) => c.C.getReaderConfig(k));
    let told = 0; window.addEventListener("font-list-changed", () => told++, { once: true }); F.notifyFontListChanged(); out.told = told;
    window.queryLocalFonts = async () => [{ fullName: "Sys One", postscriptName: "SysOne", family: "Sys" }];
    out.system = await c.common.loadFontData();
    delete window.queryLocalFonts;
    await F.deleteFont("My_Font"); F.deleteFontMeta("My_Font"); F.removeFontId("My_Font");
    out.gone = [F.getFontIds(), F.getInstalledFonts(), await F.loadFontArrayBuffer("My_Font", "ttf")];
    return out;
  }, reset),
  step("find and sort notes", async (c) => {
    const U = c.Config, out = {}, ks = (l) => l.map((x) => x.key);
    for (const t of ["note", "highlight", "annotation", ""]) for (const s of ["key", "percentage"]) for (const o of ["ASC", "DESC"])
      out[`${t || "all"} ${s} ${o}`] = ks(await U.getNotesByBookKeyAndTypeWithSort("", t, s, o));
    out.book = ks(await U.getNotesByBookKeyAndTypeWithSort(c.lib.books[0].key, "note"));
    for (const [w, t] of [["YES", "note"], ["line", "highlight"], ["书", ""], ["annotation", "note"]]) out[`find ${w} ${t}`] = ks(await U.searchNotesByKeyword(w, "", t));
    out.tags = [ks(await U.getNoteWithTags(["plants"])), ks(await U.getNoteWithTags(["plants", "to do"])), ks(await U.getNoteWithTags([]))];
    c.stamps();
    await U.deleteTagFromNotes("plants");
    out.untagged = [(await c.D.getAllRecords("notes")).map((n) => n.tag), c.stamps()];
    return out;
  }, reset),
  step("settings that go into a backup", async (c) => {
    c.C.setItem("syncRecord", "{}"); c.C.setSyncRecord({ type: "database", catergory: "sqlite", name: "notes", key: "n" }, { operation: "save", time: 5 });
    return [await c.Config.dumpConfig("config"), await c.Config.dumpConfig("sync")];
  }, reset),
];

export const helperSteps = [
  step("small helpers", (c) => {
    const U = c.common, out = {};
    out.fileName = ["a/b/c.epub", "C:\\x\\y z.tar.gz", ".gitignore", "", null, "  name  ", "dir/", "..", "."].map((x) => U.getFileNameWithoutExtension(x, "none"));
    out.day = ["2024-1-2", "2024/01/02T10", "2024.12.3", "May 2024", "", undefined].map((x) => U.formatDateToDay(x));
    out.time = [U.formatTimestamp(1700000000000), U.formatTimestamp(0), U.formatTimestamp(undefined)];
    out.color = ["#abc", "#ABCDEF", " rgb(1, 2, 300) ", "rgba(255,0,16,0.5)", "red", "#12", "rgb(-1,2,3)"].map((x) => U.parseColorInput(x));
    out.trim = ["  «Hi» there!! ", "书。", "...", "a"].map((x) => U.trimSpecialCharacters(x));
    out.pdf = [{ format: "PDF", description: "x protected PDF: #a#b#" }, { format: "PDF", description: "protected PDF: #pw# end" }, { format: "EPUB", description: "protected PDF: #pw#" }, { format: "PDF", description: "" }].map((x) => U.getPdfPassword(x));
    c.C.setListConfig("conv", "convertPDFBooks");
    out.raw = [{ format: "PDF", key: "a" }, { format: "PDF", key: "conv" }, { format: "EPUB", key: "a" }].map((x) => U.isReadingRawPDF(x));
    out.paged = [{ format: "PDF", key: "a" }, { format: "PDF", key: "conv" }, { format: "CBZ" }, { format: "EPUB" }, { format: "EPUB", layout: "pre-paginated" }, { format: "AZW3", layout: "pre-paginated" }, { format: "TXT", layout: "pre-paginated" }, {}, null].map((x) => U.isPaginatedBook(x));
    out.formats = [...U.supportedFormats].sort();
    out.textColors = U.TEXT_COLORS;
    return out;
  }, reset),
  step("menu positions", (c) => {
    const U = c.common, v = { width: 1000, height: 600 };
    return {
      sizes: [U.CONTEXT_MENU_WIDTH, U.CONTEXT_MENU_ITEM_HEIGHT, U.CONTEXT_MENU_PADDING, U.SUBMENU_GAP], height: [U.estimateMenuHeight(0), U.estimateMenuHeight(7)],
      clamp: [[10, 10], [990, 10], [10, 590], [-50, -50]].map(([l, t]) => U.clampMenuPosition(l, t, 200, 241, v)), tall: U.clampMenuPosition(10, 300, 200, 900, v),
      sub: [[100, 100], [100, 500], [950, 380]].map(([l, t]) => U.getSubmenuPosition(l, t, 33, 200, 175, v)),
      left: [100, 596, 597, 598, 900].map((l) => U.shouldSubmenuOpenLeft(l, 200, v)),
    };
  }),
  step("text rules", (c) => {
    for (const r of [{ id: "1", scope: "all", pattern: "a" }, { id: "2", scope: "book", bookKey: "k", pattern: "b" }]) { c.C.setObjectConfig(r.id, r, "textRules"); c.C.setListConfig(r.id, "textRuleList"); }
    c.C.setListConfig("lost", "textRuleList");
    return [undefined, "k", "z"].map((k) => c.common.getTextRules(k).map((r) => r.id).sort());
  }, reset),
  step("unsafe book text", (c) => ["<p style='color:red' onclick='x()'>Hi <b>there</b><style>p{}</style></p>", "<script>alert(1)</script><a href='javascript:x()'>a</a><a href='https://e.org'>b</a>", "<img src=x onerror=x()><iframe src='y'></iframe>plain & simple", ""].map((h) => c.common.sanitizeUnsafeHtml(h))),
  step("throttle", async (c) => {
    // The clock stands still in these tests, so this one uses its own.
    const real = Date.now, t0 = performance.now(); Date.now = () => 1e12 + performance.now() - t0;
    const calls = [], f = c.common.throttle((x) => calls.push(x), 120);
    f(1); f(2); f(3); const now = [...calls]; await new Promise((r) => setTimeout(r, 200)); const later = [...calls];
    await new Promise((r) => setTimeout(r, 150)); f(4); Date.now = real;
    return [now, later, calls];
  }),
  step("checksum of a file", (c) => c.common.calculateFileMD5(new File([c.bytes(c.lib.files[c.lib.books[0].key])], "a.epub"))),
  step("mark everything for sync", async (c) => { c.C.setObjectConfig("col1", { key: "col1", name: "Set", books: [] }, "bookCollection"); await c.common.generateSyncRecord(); return c.stamps(); }, reset),
  step("move a collection to the trash", (c) => {
    const { CollectionUtil } = c.core, u = new CollectionUtil(c.C);
    c.C.setObjectConfig("inner", { key: "inner", name: "In", books: ["b2"] }, "bookCollection"); c.C.setObjectConfig("outer", { key: "outer", name: "Out", books: ["b1", "inner"] }, "bookCollection");
    for (const b of ["b1", "b2", "b3"]) c.C.setListConfig(b, "favoriteBooks");
    c.common.removeCollectionToTrash("outer");
    return [c.C.getAllListConfig("deletedBooks"), c.C.getAllListConfig("favoriteBooks"), c.C.getAllObjectConfig("bookCollection"), !!u];
  }, reset),
  step("clear all data", async (c) => { sessionStorage.setItem("x", "1"); await c.common.clearAllData(); return [Object.keys({ ...localStorage }).filter((k) => !k.startsWith("i18n")).sort(), sessionStorage.length, c.mode === "browser" ? await c.forage.keys() : Object.keys(await c.folder()).length]; }, reset),
  step("old settings are brought over", async (c) => {
    c.C.setReaderConfig("themeColor", "blue"); c.C.setReaderConfig("isUseLocal", c.mode === "folder" ? "yes" : "no");
    c.common.migrateConfig();
    const first = [c.C.getReaderConfig("themeColor"), c.C.getReaderConfig("isUseLocal"), c.C.getItem("isUseLocal")];
    c.C.removeItem("isUpgradedConfig"); c.C.setItem("sortedShelfList", "[]"); c.C.setItem("noteSortCode", '{"sort":1,"order":2}'); c.C.setItem("bookSortCode", '{"sort":3,"order":1}');
    const pdf = { ...c.copy(c.lib.books[0]), key: "pdf1", format: "PDF", md5: "abcdef" }; await c.D.saveRecord(pdf, "books");
    c.C.setItem("pdfjs.history", JSON.stringify({ files: [{ fingerprint: "bcd", page: 7, zoom: "auto" }, { page: 1 }] }));
    const done = await c.fileCommon.upgradeConfig();
    return [first, done, c.C.getItem("isUpgradedConfig"), c.C.getAllListConfig("sortedShelfList"), c.C.getAllMapConfig("shelfList"), c.C.getReaderConfig("noteSortCode"), c.C.getReaderConfig("bookSortCode"), c.C.getObjectConfig("pdf1", "recordLocation", null)];
  }, reset),
  step("window messages", async (c) => {
    const U = c.common, out = {}, wait = () => new Promise((r) => setTimeout(r, 60));
    const look = () => { const v = [...document.querySelectorAll(".vex")].at(-1); return { text: v.querySelector(".vex-dialog-message")?.innerHTML, inputs: [...v.querySelectorAll("input,textarea")].map((i) => [i.tagName, i.type, i.name, i.placeholder, i.value]), labels: [...v.querySelectorAll("label")].map((l) => l.textContent), buttons: [...v.querySelectorAll("button")].map((b) => b.textContent.trim()), wide: !!v.querySelector(".custom-confirm-width") }; };
    const run = async (name, open, fill, yes) => { const answer = open(); await wait(); const seen = look(), v = [...document.querySelectorAll(".vex")].at(-1); fill?.(v); await wait(); v.querySelectorAll("button")[yes ? 0 : 1].click(); out[name] = { seen, answer: await answer }; await c.dialogsGone(); };
    const type = (sel, val) => (v) => { v.querySelector(sel).value = val; };
    await run("ask yes", () => U.vexComfirmAsync("Delete this theme?", "Delete"), null, true);
    await run("ask no", () => U.vexComfirmAsync("Delete this theme?"), null, false);
    await run("type", () => U.vexPromptAsync("Name <1>", "hint", "start"), type("input", "new"), true);
    await run("type, cancelled", () => U.vexPromptAsync("Name"), type("input", "new"), false);
    await run("long text", () => U.vexTextareaAsync("Line\nbreak", "a & b"), type("textarea", "x\ny"), true);
    await run("long text, cancelled", () => U.vexTextareaAsync("Line"), null, false);
    await run("form", () => U.vexOpenAsync({ url: "[Address]", name: 'a"b', secret: { type: "password", placeholder: "p", value: "v" } }, "Fill in", { url: "URL" }), (v) => { v.querySelector("[name=url]").value = "https://x.org"; }, true);
    await run("form, cancelled", () => U.vexOpenAsync({ url: "x" }, ""), null, false);
    return out;
  }, reset),
  step("warning about browser storage", async (c) => {
    const U = c.common, go = async (choosing, first, shown = "no") => { c.C.setItem("isNewUser", "yes"); c.C.setItem("isStorageWarningShown", shown); const opened = [], real = window.open; window.open = (u) => (opened.push(u), null); const p = U.confirmBrowserStorageWarningAsync(choosing); await new Promise((r) => setTimeout(r, 60)); const b = [...document.querySelectorAll(".vex button")], names = b.map((x) => x.textContent.trim()); b[first ? 0 : 1]?.click(); const answer = await p; await c.dialogsGone(); window.open = real; return [names, answer, opened, c.C.getItem("isStorageWarningShown")]; };
    return [await go(false, true), await go(false, false), await go(true, true), await go(true, false), await go(false, true, "yes")];
  }, reset),
  step("links to other sites ask first", async (c) => {
    const box = document.createElement("div"); box.innerHTML = '<a id="w" href="https://example.org/a?b=<1>">w</a><a id="j" href="javascript:window.__ran=1">j</a><a id="h" href="#/manager/home">h</a><a id="m" href="mailto:a@example.org">m</a>'; document.body.append(box);
    const opened = [], real = window.open; window.open = (u) => (opened.push(u), null); const out = {};
    for (const id of ["w", "j", "h", "m"]) { box.querySelector("#" + id).click(); await new Promise((r) => setTimeout(r, 80)); const v = document.querySelector(".vex"); out[id] = v ? v.querySelector(".vex-dialog-message").textContent : null; v?.querySelectorAll("button")[id === "m" ? 1 : 0].click(); await c.dialogsGone(); }
    window.open = real; box.remove(); return [out, opened, !!window.__ran];
  }, reset),
];

export const exportSteps = [];
for (const kind of ["note", "highlight"]) for (const books of ["many", "one"]) for (const format of ["csv", "json", "md", "txt", "html", "pdf"])
  exportSteps.push(step(`export ${kind}s of ${books === "many" ? "several books" : "one book"} as ${format}`, async (c, { kind, books, format }) => {
    const list = c.copy(c.lib.notes.filter((n) => (kind === "note" ? n.notes && n.notes !== "annotation" : n.notes === "")).filter((n) => books === "many" || n.bookKey === c.lib.books[0].key));
    return c.exp[kind === "note" ? "exportNotes" : "exportHighlights"](list, c.copy(c.lib.books), format);
  }, { args: { kind, books, format }, download: true, reset: kind === "note" && books === "many" && format === "csv", ...(format === "pdf" ? { modes: ["browser"] } : {}) }));
exportSteps.push(
  step("export looked-up words as csv", (c) => c.exp.exportDictionaryHistory(c.copy(c.lib.words), c.copy(c.lib.books)), { download: true }),
  step("export looked-up words as json", (c) => c.exp.exportDictionaryHistory(c.copy(c.lib.words), c.copy(c.lib.books), "json"), { download: true }),
  step("export books", (c) => c.exp.exportBooks(c.copy(c.lib.books.slice(0, 3))), { download: true }),
  step("export books with their old file names", (c) => { c.C.setReaderConfig("isExportOriginalName", "yes"); return c.exp.exportBooks(c.copy(c.lib.books.slice(0, 3))); }, { download: true, reset: true }),
  step("save a backup", (c) => c.backup.backup(), { download: true, reset: true }),
);
