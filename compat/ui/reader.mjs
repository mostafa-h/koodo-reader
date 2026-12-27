/**
 * Settings that must work in the reader: the shortcuts and "No popup when
 * selecting texts". The first steps say what the keys always did there; the
 * fixes failed before phase 4, when the reader didn't look at either setting.
 */
import { key } from "./library.mjs";

const BOOK = key(1);
const TEXT = Array.from({ length: 6 }, (_, c) => `Chapter ${c + 1}\n\n${Array.from({ length: 40 }, (_, p) => `Paragraph ${p + 1} of part ${c + 1}. ${"The river went on past the mill and the old bridge. ".repeat(5)}`).join("\n\n")}`).join("\n\n");
const same = (want) => (got) => (JSON.stringify(got) === JSON.stringify(want) ? "" : `expected ${JSON.stringify(want)}, got ${JSON.stringify(got)?.slice(0, 500)}`);
const step = (name, run, want) => ({ name: `reader: ${name}`, run, check: same(want) });
const fix = (name, run, want) => ({ name: `fix: reader, ${name}`, run, check: same(want) });

/** Opens a book of six chapters at its second. `keys` are bindings by action. */
export const openReader = async (app, { keys, reader = {}, ...more } = {}) => {
  await app.open("manager/home", { ...more, reader: { ...(keys ? { shortcutConfig: JSON.stringify(keys) } : {}), ...reader } });
  await app.page.evaluate(async ([k, t]) => { const c = window.compat; await c.Book.addBook(k, "txt", new TextEncoder().encode(t).buffer); c.C.deleteObjectConfig(k, "recordLocation"); location.hash = `#/read/${k}`; }, [BOOK, TEXT]);
  await app.page.locator("foliate-view").waitFor(); await app.idle(900);
  await app.page.evaluate(() => document.querySelector("foliate-view").goTo(1)); await app.idle(500);
  // "Loading…" while the book opens is none of the messages the steps are about.
  await app.toasts();
};
const at = (app) => app.page.evaluate(() => { const r = document.querySelector("foliate-view")?.renderer; return r ? [r.getContents()[0].index, r.page] : "left"; });
/** Where a key takes the reader: chapters and pages from here. */
const press = async (app, k) => { const a = await at(app); await app.page.keyboard.press(k); await app.idle(500); const b = await at(app); return Array.isArray(b) ? [b[0] - a[0], b[0] === a[0] ? b[1] - a[1] : 0] : b; };
const panel = (app) => app.page.locator(".open-reader-panel, .open-reader-settings").filter({ visible: true });
const tab = (app) => app.page.locator(".open-reader-panel [role=tab][aria-selected=true]").allInnerTexts().then((l) => l.map((t) => t.replace(/\s*\(?\d*\)?$/, "").trim())).catch(() => []);
export const select = async (app) => { await app.page.evaluate(() => { const d = document.querySelector("foliate-view").renderer.getContents()[0].doc, p = [...d.querySelectorAll("p")].find((e) => e.textContent.startsWith("Paragraph 1 of")), n = d.createTreeWalker(p, 4).nextNode(), r = d.createRange(); r.setStart(n, 0); r.setEnd(n, 11); d.getSelection().removeAllRanges(); d.getSelection().addRange(r); }); await app.idle(500); };
const bar = (app) => app.page.locator(".open-reader-selection-menu").count();
/** The middle of the selected text in the window. */
const middle = (app) => app.page.evaluate(() => { const d = document.querySelector("foliate-view").renderer.getContents()[0].doc, r = d.getSelection().getRangeAt(0).getBoundingClientRect(), f = d.defaultView.frameElement.getBoundingClientRect(); return [f.x + r.x + r.width / 2, f.y + r.y + r.height / 2]; });
const K = (keyCode, ...m) => ({ keyCode, ...Object.fromEntries(m.map((x) => [x, true])) });

/** A finger on the page, at a part of its width; `to` makes it a swipe. */
const finger = (app, from, to = from) => app.page.evaluate(async ([from, to]) => {
  const r = document.querySelector("foliate-view").renderer, doc = r.getContents()[0].doc, frame = doc.defaultView.frameElement.getBoundingClientRect(), box = r.getBoundingClientRect();
  const wait = (ms) => new Promise((done) => setTimeout(done, ms)), x = (part) => box.x + box.width * part, y = box.y + box.height * 0.8;
  const send = (type, part) => { const touch = new Touch({ identifier: 1, target: doc.body, clientX: x(part) - frame.x, clientY: y - frame.y, screenX: x(part), screenY: y }); doc.body.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [touch], changedTouches: [touch] })); };
  send("touchstart", from);
  if (from === to) { send("touchend", from); doc.body.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x(from) - frame.x, clientY: y - frame.y })); return; }
  for (let i = 1; i <= 8; i++) { send("touchmove", from + ((to - from) * i) / 8); await wait(20); }
  await wait(150); send("touchend", to);
}, [from, to]);
const touches = async (app, ...all) => { const out = []; for (const t of all) { const a = await at(app); await finger(app, ...t); await app.page.waitForFunction(() => !document.querySelector(".page-turn-canvas")); await app.idle(700); const b = await at(app); out.push([b[0] - a[0], b[0] === a[0] ? b[1] - a[1] : 0]); } return out; };

const keys = [
  step("the usual keys", async (app) => { await openReader(app); const out = {}; for (const k of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Space", "ArrowLeft", "Control+ArrowRight", "Control+ArrowLeft", "Shift+ArrowRight"]) out[k + (k in out ? " again" : "")] = await press(app, k); return out; }, { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [0, 1], ArrowUp: [0, -1], PageDown: [0, 1], PageUp: [0, -1], Space: [0, 1], "ArrowLeft again": [0, -1], "Control+ArrowRight": [1, 0], "Control+ArrowLeft": [-1, 0], "Shift+ArrowRight": [0, 0] }),
  step("up and down scroll a little", async (app) => { await openReader(app, { reader: { readerMode: "scroll" } }); const y = () => app.page.evaluate(() => Math.round(document.querySelector("foliate-view").renderer.start)), a = await y(); await app.page.keyboard.press("ArrowDown"); await app.idle(600); const b = await y(); await app.page.keyboard.press("ArrowUp"); await app.idle(600); return [b - a > 40 && b - a < 200, Math.abs((await y()) - a) < 5]; }, [true, true]),
  step("Escape closes what is open", async (app) => { await openReader(app); await app.page.getByRole("button", { name: "Search", exact: true }).click(); await app.idle(200); const a = await panel(app).count(); await app.page.mouse.click(620, 4); await app.page.evaluate(() => document.activeElement?.blur()); await app.page.keyboard.press("Escape"); await app.idle(200); return [a > 0, await panel(app).count(), await app.page.locator("foliate-view").count()]; }, [true, 0, 1]),
  step("the bar over selected text", async (app) => { await openReader(app); await select(app); const a = await bar(app); await app.page.keyboard.press("Escape"); await app.idle(150); return [a, await bar(app)]; }, [1, 0]),
];

const fixes = [
  fix("a finger turns pages at the sides", async (app) => { await openReader(app); return touches(app, [0.9], [0.5], [0.1]); }, [[0, 1], [0, 0], [0, -1]]),
  ...["curl", "cover", "slide", "fade", "words", "randomWords", "depth"].map((style) => fix(`page turn: ${style}`, async (app) => { await openReader(app, { reader: { openReaderPageTurn: style } }); return touches(app, [0.9], [0.9, 0.4], [0.9, 0.8], [0.1, 0.6], [0.1], [0.1, 0.6]); }, [[0, 1], [0, 1], [0, 0], [0, -1], [0, -1], [-1, 0]])),
  fix("changed page and chapter keys", async (app) => { await openReader(app, { keys: { nextPage: [K(78)], prevPage: [K(80, "ctrl", "shift")], nextChapter: [K(119)], prevChapter: [K(118)] } }); const out = []; for (const k of ["KeyN", "Control+Shift+KeyP", "F8", "F7", "ArrowRight", "Space", "Control+ArrowRight"]) out.push(await press(app, k)); return out; }, [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0], [0, 0], [0, 0]]),
  fix("changed keys work in the page as well", async (app) => { await openReader(app, { keys: { nextPage: [K(78)] } }); await app.page.frameLocator("foliate-view iframe").first().locator("p").nth(1).click({ position: { x: 4, y: 4 }, force: true }).catch(() => {}); return press(app, "KeyN"); }, [0, 1]),
  fix("up and down on other actions", async (app) => { await openReader(app, { keys: { nextPage: [K(38)], prevPage: [K(40)] } }); return [await press(app, "ArrowUp"), await press(app, "ArrowDown")]; }, [[0, 1], [0, -1]]),
  fix("keys for the panels", async (app) => {
    await openReader(app); const out = {};
    for (const [name, k] of [["contents", "F6"], ["contents tab", "Control+Alt+KeyT"], ["bookmarks", "Control+Alt+KeyB"], ["notes", "Control+Alt+KeyN"], ["highlights", "Control+Alt+KeyH"], ["options", "F7"]]) { await app.page.keyboard.press(k); await app.idle(300); const on = await panel(app).count(), t = await tab(app); await app.page.keyboard.press(k); await app.idle(300); out[name] = [on > 0, ...t.slice(0, 1), await panel(app).count()]; }
    await app.page.keyboard.press("Control+KeyF"); await app.idle(300); out.search = await app.page.evaluate(() => document.activeElement.matches(".open-reader-panel input")); return out;
  }, { contents: [true, "Contents", 0], "contents tab": [true, "Contents", 0], bookmarks: [true, "Bookmarks", 0], notes: [true, "Highlights", 0], highlights: [true, "Highlights", 0], options: [true, 0], search: true }),
  fix("a list key changes the tab", async (app) => { await openReader(app); await app.page.keyboard.press("Control+Alt+KeyB"); await app.idle(300); const a = await tab(app); await app.page.keyboard.press("Control+Alt+KeyT"); await app.idle(300); return [a[0], (await tab(app))[0], await panel(app).count()]; }, ["Bookmarks", "Contents", 1]),
  fix("a key for a bookmark", async (app) => { await openReader(app); await app.page.keyboard.press("Control+Shift+KeyB"); await app.idle(500); return app.page.evaluate(async (k) => (await window.compat.D.getRecordsByBookKey(k, "bookmarks")).length, BOOK); }, 1),
  fix("keys for selected text", async (app) => {
    await openReader(app); const out = {}, notes = () => app.page.evaluate(async (k) => (await window.compat.D.getRecordsByBookKey(k, "notes")).filter((n) => n.text === "Paragraph 1").map((n) => n.notes), BOOK);
    await select(app); await app.page.keyboard.press("Control+Shift+KeyH"); await app.idle(500); out.highlight = await notes(); await select(app); await app.page.keyboard.press("Control+Shift+KeyN"); await app.idle(400); out.note = await app.page.locator("textarea").count(); await app.page.locator("textarea").first().blur().catch(() => {}); await app.page.keyboard.press("Escape"); await app.idle(300);
    await select(app); await app.page.keyboard.press("Control+Shift+KeyR"); await app.idle(500); out.speech = await app.page.locator(".open-reader-speech").count(); await select(app); await app.page.keyboard.press("Control+Shift+KeyF"); await app.idle(900); out.search = await app.page.locator(".open-reader-panel input").first().inputValue(); return out;
  }, { highlight: [""], note: 1, speech: 1, search: "Paragraph 1" }),
  fix("without selected text those keys do nothing", async (app) => { await openReader(app); for (const k of ["H", "N", "R", "F"]) await app.page.keyboard.press(`Control+Shift+Key${k}`); await app.idle(300); return [await panel(app).count(), await app.page.locator("textarea").count(), await app.page.locator(".open-reader-speech").count()]; }, [0, 0, 0]),
  fix("Exit reader leaves the book", async (app) => { await openReader(app); await app.page.keyboard.press("F7"); await app.idle(300); await app.page.keyboard.press("Escape"); await app.idle(200); const a = [await panel(app).count(), await app.page.locator("foliate-view").count()]; await app.page.keyboard.press("Escape"); await app.idle(700); return [...a, await app.page.locator("foliate-view").count()]; }, [0, 1, 0]),
  fix("Escape still closes when Exit reader has another key", async (app) => { await openReader(app, { keys: { exitReader: [K(81)] } }); await app.page.keyboard.press("F7"); await app.idle(300); const a = await panel(app).count(); await app.page.keyboard.press("Escape"); await app.idle(200); await app.page.keyboard.press("Escape"); await app.idle(400); const b = [a > 0, await panel(app).count(), await app.page.locator("foliate-view").count()]; await app.page.keyboard.press("KeyQ"); await app.idle(700); return [...b, await app.page.locator("foliate-view").count()]; }, [true, 0, 1, 0]),
  fix("a key for the full screen", async (app) => { await openReader(app, { keys: { toggleFullscreen: [K(90)] } }); const on = () => app.page.evaluate(() => !!document.fullscreenElement); await app.page.keyboard.press("KeyZ"); await app.idle(600); const a = await on(); await app.page.keyboard.press("KeyZ"); await app.idle(600); return [a, await on()]; }, [true, false]),
  fix("no letters taken in a field", async (app) => { await openReader(app, { keys: { nextPage: [K(78)] } }); await app.page.keyboard.press("Control+KeyF"); await app.idle(300); const a = await at(app); await app.page.keyboard.type("nn"); await app.idle(400); return [await app.page.locator(".open-reader-panel input").first().inputValue(), JSON.stringify(a) === JSON.stringify(await at(app))]; }, ["nn", true]),
  fix("no popup when selecting", async (app) => { await openReader(app, { reader: { isDisablePopup: "yes" } }); await select(app); const a = await bar(app), [x, y] = await middle(app); await app.page.mouse.click(x, y, { button: "right" }); await app.idle(400); const b = await bar(app); await app.page.keyboard.press("Escape"); await app.idle(200); return [a, b, await bar(app)]; }, [0, 1, 0]),
  fix("no popup, right click beside the text", async (app) => { await openReader(app, { reader: { isDisablePopup: "yes" } }); await select(app); const [x, y] = await middle(app); await app.page.mouse.click(x + 300, y + 200, { button: "right" }); await app.idle(400); const a = await bar(app); await select(app); await app.page.keyboard.press("Control+Shift+KeyF"); await app.idle(600); return [a, await app.page.locator(".open-reader-panel input").first().inputValue()]; }, [0, "Paragraph 1"]),
];

export const reader = [...keys, ...fixes];
