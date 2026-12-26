/** What the library's pages did before the rewrite. Results are in expected.json. */
import { EMPTY_SERIES, SERIES, key, names } from "./library.mjs";

const step = (name, run) => ({ name, run });
const chip = (app, label) => app.page.locator(".book-list-filters").getByRole("button", { name: label, exact: true });
const page = async (app) => ({ at: await app.where(), heading: await app.heading(), titles: await app.titles() });
const select = async (app, name) => { await app.item(name).hover(); await app.item(name).locator(".book-selected-icon").click(); await app.idle(120); };
const bar = (app, text) => app.page.locator(".booklist-manage-container").getByText(text, { exact: true }).first();
/**
 * Chooses from "More actions". The old menu opened outside the window, so
 * there its items are pressed without the mouse.
 */
const choose = async (app, first, second) => {
  await bar(app, "More actions").click(); await app.idle(150);
  const old = app.page.locator(".select-more-actions").first();
  if (await old.count()) {
    await old.evaluate((menu, [first, second]) => {
      const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
      const item = [...menu.querySelectorAll("span")].find((e) => own(e) === first);
      (second ? [...item.parentElement.querySelectorAll("span")].find((e) => own(e) === second) : item).click();
    }, [first, second]);
    return;
  }
  await app.page.getByRole("menuitem", { name: first, exact: true }).click();
  if (second) await app.page.getByRole("menuitem", { name: second, exact: true }).click();
};
const selected = async (app) => ({ on: await app.store("manager.isSelectBook"), books: app.names(await app.store("manager.selectedBooks")).sort() });

const lists = [
  step("list: all books, by name", async (app) => { await app.open(); return page(app); }),
  step("list: newest first, without pinned books", async (app) => { await app.open("manager/home", { config: { topBooks: [] }, reader: { bookSortCode: '{"sort":3,"order":2}' } }); return page(app); }),
  step("list: several pinned books, last pinned first", async (app) => { await app.open("manager/home", { config: { topBooks: [key(9), "1690000000001", key(3)] } }); return (await app.titles(false)).slice(0, 5); }),
  step("list: favorites, last added first", async (app) => { await app.open("manager/favorite", { config: { topBooks: [] } }); return page(app); }),
  step("list: a pinned favorite comes first", async (app) => { await app.open("manager/favorite", { config: { topBooks: [key(20)] } }); return page(app); }),
  step("list: a shelf", async (app) => { await app.open(); await app.nav("To read").click(); await app.idle(); return page(app); }),
  step("list: an empty shelf", async (app) => { await app.open(); await app.nav("Bare").click(); await app.idle(); return { at: await app.where(), text: await app.page.locator(".app-shell__main h1").innerText() }; }),
  step("list: no favorites", async (app) => { await app.open("manager/favorite", { config: { favoriteBooks: [] } }); return { at: await app.where(), mode: await app.store("sidebar.mode") }; }),
  step("list: trash", async (app) => { await app.open("manager/trash"); return page(app); }),
  step("list: trash with a series", async (app) => { await app.open("manager/trash", { config: { deletedBooks: [SERIES, key(60)] } }); return page(app); }),
  step("list: a series in the trash gives its books back", async (app) => { await app.open("manager/home", { config: { deletedBooks: [SERIES] } }); return page(app); }),
  step("list: books on shelves hidden", async (app) => { await app.open("manager/home", { reader: { isHideShelfBook: "yes" } }); return page(app); }),
  step("list: hiding shelved books doesn't change favorites", async (app) => { await app.open("manager/favorite", { reader: { isHideShelfBook: "yes" } }); return page(app); }),
  step("list: original file names", async (app) => { await app.open("manager/home", { reader: { isUseOriginalName: "yes" }, config: { topBooks: [] } }); const out = {}; for (const view of ["Card", "List", "Cover"]) { await app.page.getByRole("button", { name: view, exact: true }).click(); await app.idle(); out[view] = (await app.page.locator(app.ITEM).nth(3).innerText()).split("\n")[0]; } return out; }),
  step("list: an empty library", async (app) => { await app.open(); await app.page.evaluate(() => window.compat.D.deleteAllRecords("books")); await app.page.evaluate(() => { localStorage.removeItem("bookCollection"); localStorage.removeItem("deletedBooks"); }); await app.load("manager/home"); await app.idle(500); return { at: await app.where(), text: await app.page.locator(".app-shell__main").innerText() }; }),
  step("filter: every reading status", async (app) => {
    await app.open();
    const out = { chips: await app.page.locator(".book-list-filters button").evaluateAll((b) => b.map((x) => [x.textContent, x.getAttribute("aria-pressed")])) };
    for (const label of ["Reading", "Finished", "Unread"]) { if (!(await chip(app, label).count())) continue; await chip(app, label).click(); await app.idle(); out[label] = { heading: await app.heading(), titles: await app.titles(), pressed: await chip(app, label).getAttribute("aria-pressed") }; }
    return out;
  }),
  step("filter: nothing matches", async (app) => {
    await app.open("manager/favorite", { config: { favoriteBooks: [key(20)] } });
    await chip(app, "Finished").click(); await app.idle();
    const out = { at: await app.where(), heading: await app.heading(), text: await app.page.locator(".book-list-item-box").innerText() };
    await app.page.getByRole("button", { name: "Show all books" }).click(); await app.idle();
    return { ...out, after: await app.titles() };
  }),
  step("view: card, list, cover are remembered", async (app) => {
    await app.open();
    const out = {};
    for (const view of ["List", "Cover", "Card"]) {
      const b = app.page.getByRole("button", { name: view, exact: true });
      await b.click(); await app.idle();
      out[view] = { saved: await app.reader("viewMode"), pressed: await b.getAttribute("aria-pressed"), titles: (await app.titles(false)).slice(0, 4), slider: await app.page.locator(".book-card-scale-slider").count() };
    }
    out.titles = {};
    for (const view of ["list", "cover"]) { await app.page.evaluate((v) => window.compat.C.setReaderConfig("viewMode", v), view); await app.load("manager/home"); await app.idle(); out.titles[view] = await app.titles(); }
    return out;
  }),
  step("view: cover size", async (app) => { await app.open(); const s = app.page.locator(".book-card-scale-slider"), out = { name: await s.getAttribute("aria-label"), min: await s.getAttribute("min"), max: await s.getAttribute("max"), step: await s.getAttribute("step") }; await s.fill("1.5"); await app.idle(); return { ...out, saved: await app.reader("cardScale"), size: (await app.cover("Amber Garden").boundingBox()).height, titles: (await app.titles()).length }; }),
  step("list: text on the three kinds of tile", async (app) => {
    const out = {};
    for (const view of ["card", "list", "cover"]) {
      await app.open("manager/home", { reader: { viewMode: view } });
      out[view] = {};
      for (const n of ["Amber Garden", "Amber River", "Amber Letters", "Amber Clock", "Quiet Garden", "Silver Clock"]) {
        if (!(await app.item(n).count())) { await app.search(n); }
        out[view][n] = (await app.item(n).innerText()).replace(/\s*\n\s*/g, " | ");
        const c = app.cover(n);
        out[view][n + " name"] = await c.getAttribute("aria-label");
      }
    }
    return out;
  }),
];

const opening = [
  step("open: a click on a book", async (app) => { const out = {}; for (const view of ["card", "list", "cover"]) { await app.open("manager/home", { reader: { viewMode: view } }); await app.cover("Amber River").click(); await app.idle(); out[view] = [await app.opened(), (await app.store("book.currentBook")).name]; } return out; }),
  step("open: with the Enter key", async (app) => { await app.open(); await app.cover("Amber River").focus(); await app.page.keyboard.press("Enter"); await app.idle(); return app.opened(); }),
  step("open: a series shows its books", async (app) => {
    const out = {};
    for (const view of ["card", "list", "cover"]) { await app.open("manager/home", { reader: { viewMode: view, bookSortCode: '{"sort":3,"order":1}' } }); await app.cover("Harbour series").click(); await app.idle(); out[view] = { title: await app.page.getByRole("dialog").getByRole("heading").first().innerText(), books: await app.page.locator(".collection-detail .book-item-title").allInnerTexts(), key: await app.store("collection.currentCollectionKey"), recent: app.names(await app.setting("recentBooks")) }; }
    return out;
  }),
  step("menu: right click and the three dots", async (app) => {
    const out = {};
    for (const view of ["card", "list", "cover"]) {
      await app.open("manager/home", { reader: { viewMode: view, bookSortCode: '{"sort":3,"order":1}' } });
      out[view] = {};
      for (const n of ["Amber Garden", "Harbour series"]) {
        await app.cover(n).click({ button: "right" }); await app.idle(150);
        const menu = app.page.locator(".action-dialog-container").first();
        out[view][n] = { items: (await menu.innerText()).split("\n").map((x) => x.trim()).filter(Boolean), book: (await app.store("book.currentBook")).name };
        await app.page.evaluate(() => window.compat.store.getState().handleActionDialog(false)); await app.idle(100);
        await app.page.mouse.move(700, 5);
      }
      await app.item("Amber River").locator(".book-more-action").click(); await app.idle(150);
      out[view].dots = (await app.store("book.currentBook")).name;
    }
    return out;
  }),
];

const selecting = [
  step("select: ticking, clicking and leaving", async (app) => {
    const out = {};
    for (const view of ["card", "list", "cover"]) {
      await app.open("manager/home", { reader: { viewMode: view, bookSortCode: '{"sort":3,"order":1}' } });
      out[view] = [];
      await select(app, "Amber River"); out[view].push(await selected(app));
      await app.cover("Amber Garden").click(); await app.cover("Harbour series").click(); out[view].push(await selected(app));
      await app.cover("Amber River").click(); out[view].push(await selected(app), await app.opened());
      await app.page.keyboard.press("Escape"); out[view].push(await selected(app));
    }
    return out;
  }),
  step("select: ranges with Shift", async (app) => {
    await app.open("manager/home", { config: { topBooks: [], bookCollection: {} }, reader: { bookSortCode: '{"sort":3,"order":1}' } });
    const out = [], press = async (n) => { await app.cover(names[n - 1]).click({ modifiers: ["Shift"] }); await app.idle(100); out.push(await selected(app)); };
    await select(app, names[3]);
    await press(7); await press(2); await press(5);
    await bar(app, "Cancel").click(); await app.idle(100); out.push(await selected(app));
    return out;
  }),
  step("select: the bar's buttons", async (app) => {
    await app.open(); await select(app, "Amber Garden");
    const texts = async () => (await app.page.locator(".booklist-manage-container").innerText()).split("\n").map((x) => x.trim()).filter(Boolean);
    const out = { one: await texts() };
    await app.cover("Harbour series").scrollIntoViewIfNeeded().catch(() => {});
    await app.page.evaluate((k) => { const s = window.compat.store.getState(); s.handleSelectedBooks([...s.manager.selectedBooks, k]); }, SERIES); await app.idle(100);
    out.withSeries = await texts();
    return out;
  }),
  step("select: all and none", async (app) => {
    await app.open("manager/home", { config: { bookCollection: {} } }); await select(app, "Amber Garden");
    await bar(app, "Select all").click(); await app.idle(100); const all = (await selected(app)).books.length;
    await bar(app, "Deselect all").click(); await app.idle(100);
    return { all, none: await selected(app), again: await bar(app, "Select all").count() };
  }),
  step("select: all on a shelf", async (app) => { await app.open("manager/home", { config: { bookCollection: {} } }); await app.nav("To read").click(); await app.idle(); await select(app, "Amber Garden"); await bar(app, "Select all").click(); await app.idle(100); return selected(app); }),
  step("select: add to favorites", async (app) => { await app.open(); await select(app, "Amber River"); await app.cover("Amber Clock").click(); await bar(app, "Add to favorite").click(); await app.idle(); return { favorites: app.names(await app.setting("favoriteBooks")).sort(), selected: await selected(app), toasts: await app.toasts() }; }),
  step("select: add to a shelf, a collection, get covers, delete", async (app) => {
    const out = {};
    for (const text of ["Add to shelf", "Add to collection", "Get covers", "Delete"]) {
      await app.open(); await select(app, "Amber River"); await app.cover("Amber Garden").click(); await bar(app, text).click(); await app.idle();
      out[text] = { dialog: (await app.page.locator("[role=dialog], [role=alertdialog]").first().innerText()).split("\n")[0], collection: app.names(await app.store("collection.collectionDialogBooks")).sort() };
    }
    await app.page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click(); await app.idle(500);
    return { ...out, trash: app.names(await app.setting("deletedBooks")).sort(), selected: await selected(app) };
  }),
  step("select: only collections", async (app) => { await app.open("manager/home", { reader: { bookSortCode: '{"sort":3,"order":1}' } }); await select(app, "Harbour series"); const out = {}; for (const text of ["Add to collection", "Get covers"]) { await bar(app, text).click(); await app.idle(150); out[text] = await app.toasts(); } return out; }),
  step("select: delete the reading cache", async (app) => { await app.open(); await select(app, "Amber River"); await choose(app, "Delete pre-cache"); await app.idle(); return app.toasts(); }),
  ...[
    ["Amber River", "Export books"],
    ...["CSV", "Markdown", "TXT", "HTML", "JSON"].map((format) => ["Amber Garden", "Export notes", format]),
    ["Amber Garden", "Export highlights", "CSV"], ["Amber Garden", "Export dictionary history", "JSON"],
    ["Quiet Garden", "Export notes", "CSV"], ["Quiet Garden", "Export highlights", "CSV"], ["Quiet Garden", "Export dictionary history", "CSV"],
  ].map(([book, first, second]) => step(`select: ${[first, second].filter(Boolean).join(" as ")}, ${book}`, async (app) => {
    await app.open("manager/home", { reader: { bookSortCode: '{"sort":3,"order":1}' } }); await select(app, book); await choose(app, first, second);
    await app.idle(1200);
    return { files: (await app.page.evaluate(() => window.savedFiles)).map((n) => n.replace(/\d{4}-\d\d?-\d\d?/g, "DATE").replace(/\d{6,}/g, "N")), toasts: (await app.toasts()).filter((t) => !/^(Export|Exporting)…?\.*$/.test(t)) };
  })),
];

const dragging = [
  step("drag: onto the sidebar", async (app) => {
    const out = {};
    for (const [to, list] of [["favorite", "favoriteBooks"], ["trash", "deletedBooks"], ["To read", "shelfList"]]) {
      await app.open(); await app.drag(app.item("Amber River"), app.nav(to));
      const saved = await app.setting(list);
      out[to] = { saved: app.names(list === "shelfList" ? saved[to] : saved), toasts: await app.toasts(), at: await app.where(), mode: await app.store("sidebar.mode"), shelf: await app.store("sidebar.shelfTitle") };
    }
    return out;
  }),
  step("drag: a book that is there already", async (app) => { const out = {}; for (const to of ["favorite", "To read"]) { await app.open(); await app.drag(app.item("Amber Garden"), app.nav(to)); out[to] = [await app.toasts(), await app.where()]; } return out; }),
  step("drag: every selected book", async (app) => { await app.open(); await select(app, "Amber River"); await app.cover("Amber Clock").click(); await app.drag(app.item("Amber Clock"), app.nav("To read")); return app.names((await app.setting("shelfList"))["To read"]).sort(); }),
  step("drag: a book onto a book, a collection", async (app) => {
    const reader = { bookSortCode: '{"sort":3,"order":1}' };
    await app.open("manager/home", { reader }); await app.drag(app.item("Amber River"), app.item("Amber Clock"));
    const out = { book: { asked: await app.store("collection.isOpenAddCollectionDialog"), books: app.names(await app.store("collection.collectionDialogBooks")) } };
    await app.open("manager/home", { reader }); await app.drag(app.item("Amber River"), app.item("Harbour series"));
    out.series = { books: app.names((await app.setting("bookCollection"))[SERIES].books), toasts: await app.toasts(), titles: (await app.titles(false)).slice(0, 5) };
    await app.open("manager/home", { reader }); await app.drag(app.item("Harbour series"), app.item("Amber River"));
    out.back = await app.store("collection.isOpenAddCollectionDialog");
    await app.open("manager/home", { reader }); await app.drag(app.item("Amber River"), app.item("Amber River"));
    out.itself = await app.store("collection.isOpenAddCollectionDialog");
    return out;
  }),
  step("drag: out of another collection", async (app) => {
    await app.open("manager/home", { reader: { bookSortCode: '{"sort":3,"order":1}' } });
    const data = await app.page.evaluateHandle((k) => { const d = new DataTransfer(); d.setData("application/x-koodo-book", JSON.stringify([k])); return d; }, key(12));
    for (const type of ["dragenter", "dragover", "drop"]) await app.item("Nothing yet").dispatchEvent(type, { dataTransfer: data });
    await app.idle();
    const all = await app.setting("bookCollection");
    return { from: app.names(all[SERIES].books), to: app.names(all[EMPTY_SERIES].books), toasts: await app.toasts() };
  }),
  step("drag: what is under the book is marked", async (app) => {
    await app.open("manager/home", { reader: { bookSortCode: '{"sort":3,"order":1}' } });
    const marked = (l) => l.evaluate((e) => [e, ...e.querySelectorAll("*")].some((x) => /drop-target/.test(x.className?.baseVal ?? x.className)));
    const out = {};
    for (const [n, to] of [["shelf", app.nav("To read")], ["favorite", app.nav("favorite")], ["trash", app.nav("trash")], ["book", app.item("Amber Clock")], ["series", app.item("Harbour series")]]) { await app.drag(app.item("Amber River"), to, "enter"); await app.idle(100); out[n] = await marked(to); }
    return out;
  }),
  step("drop: files from outside", async (app) => {
    await app.open();
    const data = await app.dropFiles([["New book.txt", "Chapter 1\n\nBrand new."], ["picture.xyz", "no"], ["Folder|in a folder.txt", "Chapter 1\n\nA book from a folder, long enough."]]);
    const out = { shown: await app.page.getByText("Drop your books here").isVisible() };
    await app.page.locator(".drag-background").dispatchEvent("drop", { dataTransfer: data }); await app.idle(2500);
    return { ...out, toasts: (await app.toasts()).filter((t) => !/^Importing/.test(t)), gone: !(await app.page.getByText("Drop your books here").isVisible()), books: await app.page.evaluate(async () => (await window.compat.D.getAllRecords("books")).slice(64).map((b) => b.name)) };
  }),
  step("drop: a click takes the message away", async (app) => { await app.open(); await app.dropFiles([["a.txt", "a"]]); await app.page.locator(".drag-background").click({ position: { x: 5, y: 5 } }); await app.idle(100); return app.page.getByText("Drop your books here").isVisible(); }),
  step("drop: pictures from a page are ignored", async (app) => { await app.open(); const data = await app.page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(["x"], "a.png")); d.setData("text/html", "<img>"); return d; }); await app.page.locator(".app-shell__main").dispatchEvent("dragenter", { dataTransfer: data }); await app.idle(100); return app.page.getByText("Drop your books here").isVisible(); }),
];

const searching = [
  ...[["clock", "enter"], ["  WRITER b ", "icon"], ["series", "enter"], ["late winter", "enter"], ["zzz", "enter"]].map(([q, how]) => step(`search: "${q}"`, async (app) => { await app.open(); await app.search(q, how); return page(app); })),
  step("search: from another page", async (app) => { const out = {}; for (const hash of ["manager/dashboard", "manager/trash", "manager/stats", "manager/favorite"]) { await app.open(hash); await app.search("clock"); out[hash] = { at: await app.where(), mode: await app.store("sidebar.mode"), heading: await app.heading() }; } return out; }),
  step("search: ends", async (app) => {
    await app.open(); await app.search("clock"); await app.page.locator(".header-search-text").click(); await app.idle();
    const out = { heading: await app.heading(), text: await app.page.locator(".header-search-box").inputValue() };
    await app.search("clock"); await app.nav("favorite").click(); await app.idle();
    return { ...out, then: await app.heading() };
  }),
  step("search: with a reading status", async (app) => { await app.open(); await app.search("amber"); await chip(app, "Finished").click(); await app.idle(); return page(app); }),
  step("search: a book in a collection shows the collection", async (app) => { await app.open(); await app.search("quiet orchard"); return page(app); }),
  step("search: wishlist and read entries", async (app) => {
    await app.open();
    await app.page.evaluate(async () => { const m = await import("/src/utils/catalog/catalogStore.ts"); m.saveCatalogBook({ title: "Clockwork wish", author: "Someone", status: "want", source: "manual" }); m.saveCatalogBook({ title: "Read clock", author: "Else", status: "read", source: "manual" }); });
    await app.search("clock");
    return { heading: await app.heading(), text: (await app.page.locator(".book-list-item-box").innerText()).match(/Clockwork wish|Read clock/g) };
  }),
  step("search: notes and highlights", async (app) => { const out = {}; for (const [mode, q] of [["note", "bold"], ["highlight", "text 13"], ["note", "zzz"]]) { await app.open(`manager/${mode}`); await app.search(q); out[`${mode} ${q}`] = { at: await app.where(), cards: await app.page.locator(".card-list-item").count(), hint: await app.page.locator(".header-search-box").getAttribute("placeholder") }; } return out; }),
  step("search: the field's hint", async (app) => { const out = {}; for (const m of ["home", "note", "highlight", "stats"]) { await app.open(`manager/${m}`); out[m] = await app.page.locator(".header-search-box").getAttribute("placeholder"); } return out; }),
];

const shell = [
  step("sidebar: every page", async (app) => {
    await app.open("manager/dashboard", { config: { deletedBooks: [key(60)] } });
    const out = { groups: await app.page.locator(".app-nav").innerText() };
    for (const id of ["dashboard", "discover", "home", "wishlist", "read", "favorite", "trash", "journal", "note", "highlight", "stats", "To read"]) { await app.nav(id).click(); await app.idle(250); out[id] = { at: await app.where(), mode: await app.store("sidebar.mode"), on: await app.page.locator(".app-nav [aria-current=page]").allInnerTexts() }; }
    await app.nav("settings").click(); out.settings = await app.store("manager.isSettingOpen");
    return out;
  }),
  step("sidebar: narrow", async (app) => {
    await app.open();
    await app.page.getByRole("button", { name: "Collapse sidebar" }).click(); await app.idle(200);
    const read = async () => ({ saved: await app.reader("isCollapsed"), width: (await app.page.locator(".app-nav").boundingBox()).width, names: await app.page.locator(".app-nav button").evaluateAll((b) => b.map((x) => x.getAttribute("aria-label"))), tips: await app.page.locator(".app-nav button[data-tooltip-content]").count() });
    const out = { narrow: await read() };
    await app.load("manager/home"); await app.idle(200); out.reloaded = await read();
    await app.page.getByRole("button", { name: "Expand sidebar" }).click(); await app.idle(200);
    out.wide = { saved: await app.reader("isCollapsed"), width: (await app.page.locator(".app-nav").boundingBox()).width };
    await app.page.setViewportSize({ width: 900, height: 760 }); await app.idle(200); out.tablet = { width: (await app.page.locator(".app-nav").boundingBox()).width, button: await app.page.getByRole("button", { name: "Collapse sidebar" }).count() };
    await app.page.setViewportSize({ width: 390, height: 760 }); await app.idle(200); out.phone = await app.page.locator(".app-nav").isVisible();
    return out;
  }),
  step("sidebar: a new shelf", async (app) => {
    const out = {}, input = app.page.locator("#sidebar-new-shelf");
    for (const [text, how] of [["My shelf", "Enter"], ['A: "b" <c>?', "Confirm"], ["To read", "Enter"], ["", "Enter"], ["Gone", "Escape"]]) {
      await app.open(); await app.page.getByRole("button", { name: "New shelf" }).first().click(); await app.idle(100);
      const focused = await input.evaluate((e) => e === document.activeElement);
      await input.pressSequentially(text);
      if (how === "Confirm") await app.page.getByRole("button", { name: "Confirm" }).click(); else await input.press(how);
      await app.idle(200);
      out[text || "(empty)"] = { focused, toasts: await app.toasts(), open: await input.count(), shelves: Object.keys(await app.setting("shelfList")).sort(), order: await app.setting("sortedShelfList"), shown: await app.page.locator(".app-nav button[id^=sidebar-]").evaluateAll((b) => b.map((x) => x.textContent).slice(11, -1)) };
    }
    return out;
  }),
  step("sidebar: shelves folded, counted, managed", async (app) => {
    await app.open("manager/home", { reader: { isShowShelfBookCount: "yes" } });
    const t = app.page.locator(".app-nav [aria-expanded]"), out = { open: await t.getAttribute("aria-expanded"), text: await app.nav("To read").innerText(), order: await app.page.locator(".app-nav button[id^=sidebar-]").evaluateAll((b) => b.map((x) => x.id)) };
    await t.click(); await app.idle(100); out.folded = [await t.getAttribute("aria-expanded"), await app.nav("To read").count()];
    await app.page.getByRole("button", { name: "Manage shelf" }).click(); await app.idle(150); out.manage = await app.store("backupPage.isOpenSortShelfDialog");
    return out;
  }),
  step("header: sync that isn't set up", async (app) => { await app.open(); await app.page.locator(".header").getByRole("button", { name: "Sync" }).click(); await app.idle(); return { toasts: await app.toasts(), settings: await app.store("manager.isSettingOpen"), page: await app.store("manager.settingMode") }; }),
  step("header: sort menu", async (app) => { await app.open(); await app.page.locator(".header-sort-icon").click(); await app.idle(200); return { open: await app.store("manager.isSortDisplay"), items: (await app.page.locator(".sort-dialog-container").innerText()).split("\n").filter(Boolean) }; }),
  step("start: the last read book", async (app) => {
    const out = {};
    for (const [n, recent] of [["book", [key(2)]], ["series", [SERIES]], ["in a series", [key(12)]], ["gone", ["1"]]]) { await app.open("manager/dashboard", { config: { recentBooks: recent }, reader: { isOpenBook: "yes" } }); await app.idle(600); out[n] = { opened: (await app.opened()).filter((u) => /read/.test(u)), detail: await app.store("collection.isOpenCollectionDetailDialog"), key: await app.store("collection.currentCollectionKey") }; }
    return out;
  }),
  step("start: a shelf", async (app) => { const out = {}; for (const shelf of ["To read", "No such"]) { await app.open("manager/dashboard", { reader: { startupShelf: shelf } }); out[shelf] = { at: await app.where(), mode: await app.store("sidebar.mode"), heading: await app.heading() }; } return out; }),
  step("start: where the library is asked", async (app) => {
    const out = {};
    for (const [n, value] of [["never asked", null], ["in the app", "no"], ["folder not found", "yes"]]) { await app.open("manager/dashboard", { config: { isUseLocal: value } }); await app.idle(300); out[n] = await app.store("backupPage.isOpenLocalFileDialog"); }
    await app.page.evaluate(() => localStorage.setItem("isUseLocal", "no"));
    return out;
  }),
  step("start: addresses", async (app) => { await app.open(); const out = {}; for (const h of ["", "stats", "no/such/page", "nothing", "manager/dashboard"]) { await app.load(h).catch(() => {}); await app.idle(200); out[h] = await app.where(); } return out; }),
  step("start: old reader links", async (app) => { await app.open(); const out = {}; for (const h of [`epub/${key(1)}?title=x&file=${key(1)}`, `read/${key(1)}`]) { await app.page.goto("about:blank"); await app.page.goto(`${app.url}/#/${h}`); await app.idle(500); out[h] = await app.where(); } await app.load("manager/home"); return out; }),
  step("start: the app's language", async (app) => { await app.open(); const out = {}; for (const [l, w] of [["zh", "zhCN"], ["cht", "zhTW"], ["de", "de"], ["zhMO", "zhTW"]]) { await app.page.evaluate((x) => window.compat.C.setReaderConfig("lang", x), l); await app.load("manager/home"); await app.idle(200); out[l] = [await app.page.evaluate(async () => (await import("/src/i18n.tsx").catch(() => import("/src/i18n.ts"))).default.language), await app.nav("home").innerText()]; } return out; }),
  step("start: the language of the first start", async (app) => { await app.open(); const out = {}; for (const l of ["en-GB", "zh-CN", "zh-SG", "zh-TW", "zh-HK", "zh-MO", "de-AT", "pt-BR", "fr-CA", "ru", "ga-IE", "bo-CN", "tl-PH", "xx"]) { await app.page.evaluate((x) => { sessionStorage.setItem("testLanguage", x); window.compat.C.setReaderConfig("lang", ""); }, l); await app.load("manager/home"); await app.idle(120); out[l] = await app.reader("lang"); } await app.page.evaluate(() => { sessionStorage.removeItem("testLanguage"); window.compat.C.setReaderConfig("lang", "en"); }); return out; }),
  step("shell: Escape and dialogs", async (app) => { await app.open(); await select(app, "Amber River"); await bar(app, "Delete").click(); await app.idle(150); await app.page.keyboard.press("Escape"); await app.idle(200); const first = await selected(app); await app.page.keyboard.press("Escape"); await app.idle(200); return [first, await selected(app)]; }),
];

const card = (app, text) => app.page.locator(".card-list-item").filter({ hasText: text }).first();
const cards = async (app) => app.page.locator(".card-list-item").evaluateAll((all) => all.map((e) => e.innerText.match(/A plain note|bold|markup|note in a book|Marked text \d+/)?.[0]));
const notes = [
  step("notes: what a card shows", async (app) => { const out = {}; for (const [mode, texts] of [["note", ["A plain note", "bold", "markup"]], ["highlight", ["Marked text 53"]]]) { await app.open(`manager/${mode}`); for (const t of texts) out[t] = await card(app, t).evaluate((e) => ({ words: e.innerText.match(/\w+/g).sort(), tags: [...e.querySelectorAll("h1, strong, li, i, img[onerror]")].map((x) => x.tagName) })); } return { ...out, broken: await app.page.evaluate(() => window.broken ?? 0) }; }),
  ...[["note", 1, 2], ["note", 1, 1], ["note", 2, 2], ["highlight", 1, 2]].map(([mode, sort, order]) => step(`notes: order and length, ${mode} ${sort} ${order}`, async (app) => {
    await app.open(`manager/${mode}`, { reader: { noteSortCode: JSON.stringify({ sort, order }) } });
    const first = (await cards(app)).slice(0, 4), box = app.page.locator(".card-list-container");
    for (let i = 0; i < 6; i++) { await box.evaluate((b) => { b.scrollTop = b.scrollHeight; }); await app.idle(400); }
    const all = new Set(await cards(app));
    return { first, all: mode === "note" ? [...all] : all.size };
  })),
  step("notes: edit", async (app) => { await app.open("manager/note"); await card(app, "A plain note").locator('[data-tooltip-content="Edit"], [aria-label="Edit"]').first().locator("xpath=descendant-or-self::*[last()]").click(); await app.idle(300); return { shown: await app.store("manager.isShowPopupNote"), key: await app.store("reader.noteKey"), text: await app.page.locator(".editor-box").inputValue() }; }),
  step("notes: show in the book", async (app) => { await app.open("manager/note"); await card(app, "A plain note").locator('[data-tooltip-content="Show in the book"], [aria-label="Show in the book"]').first().locator("xpath=descendant-or-self::*[last()]").click(); await app.idle(300); return { opened: await app.opened(), place: (await app.setting("recordLocation"))[key(1)] }; }),
  step("notes: one book", async (app) => {
    await app.open("manager/note"); const s = app.page.locator(".note-list-header select"), out = { choices: (await s.locator("option").allInnerTexts()).sort() };
    await s.selectOption({ label: "Amber River" }); await app.idle(); out.one = await cards(app);
    return out;
  }),
  step("notes: tags", async (app) => {
    await app.open("manager/note"); const tag = (t) => app.page.locator(".note-list-header").getByText(t, { exact: true }).first(), out = {};
    out.tags = (await app.page.locator(".note-list-header .tag-list-item").allInnerTexts()).map((x) => x.trim());
    await tag("plants").click(); await app.idle(); out.plants = await cards(app);
    await tag("plants").click(); await app.idle(); out.off = await cards(app);
    await tag("unused").click(); await app.idle(); out.unused = [await cards(app), await app.where()];
    return out;
  }),
  step("notes: tags on highlights", async (app) => { await app.open("manager/highlight"); await app.page.locator(".note-list-header").getByText("plants", { exact: true }).first().click(); await app.idle(); return cards(app); }),
  step("notes: a new tag", async (app) => { const out = {}; for (const how of ["Enter", "leave"]) { await app.open("manager/note"); await app.page.locator(".note-list-header .tag-list-item-new").click(); await app.page.locator("#newTag").fill("fresh"); if (how === "Enter") await app.page.locator("#newTag").press("Enter"); else await app.page.mouse.click(600, 700); await app.idle(); out[how] = [await app.setting("noteTags"), await app.page.locator("#newTag").count()]; } return out; }),
  step("notes: delete a tag", async (app) => {
    await app.open("manager/note"); await app.page.locator(".note-list-header").getByText("plants", { exact: true }).first().click(); await app.idle();
    await app.page.locator(".note-list-header .tag-list-item").filter({ hasText: "plants" }).locator(".delete-digest-button").click(); await app.idle(200);
    const out = { dialog: await app.page.getByRole("alertdialog").innerText() };
    await app.page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click(); await app.idle(500);
    return { ...out, tags: await app.setting("noteTags"), left: await app.page.evaluate(async () => (await window.compat.D.getAllRecords("notes")).filter((n) => n.tag.includes("plants")).length), others: await app.page.evaluate(async () => (await window.compat.D.getAllRecords("notes")).filter((n) => n.tag.includes("to do")).length) };
  }),
  step("notes: none", async (app) => { const out = {}; for (const m of ["note", "highlight"]) { await app.open(); await app.page.evaluate(() => window.compat.D.deleteAllRecords("notes")); await app.load(`manager/${m}`); await app.idle(); out[m] = await app.page.locator(".app-shell__main h1").innerText(); } return out; }),
  step("notes: tags in the note editor", async (app) => {
    await app.open("manager/note"); await app.page.evaluate((k) => { const s = window.compat.store.getState(); s.handleNoteKey(k); s.handleShowPopupNote(true); }, app.lib.notes[0].key); await app.idle(400);
    const box = app.page.locator(".note-editor-dialog, .popup-box-container"), on = async () => (await box.locator(".active-tag, [aria-pressed=true].tag-list-item, .tag-list-item [aria-pressed=true]").allInnerTexts()).map((x) => x.trim());
    const out = { before: await on(), remove: await box.locator(".delete-digest-button").count() };
    await box.getByText("to do", { exact: true }).click(); await app.idle(150); out.after = await on();
    await box.getByText(/^(Save|Confirm)/).first().click(); await app.idle(500);
    return { ...out, saved: await app.page.evaluate(async (k) => (await window.compat.D.getRecord(k, "notes")).tag, app.lib.notes[0].key) };
  }),
];

export const steps = [...lists, ...opening, ...selecting, ...dragging, ...searching, ...shell, ...notes];
