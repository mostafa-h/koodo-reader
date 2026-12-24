/**
 * Sizes, places and colours of the parts that must keep their look: books in
 * the three views, the page heading, the sidebar and the header. Collections,
 * notes, tags and the selection bar get a new look and aren't measured. The
 * list's letters were Arial by mistake (see fixes.mjs).
 */
import { key } from "./library.mjs";
import { openSetting } from "./settings.mjs";

const COMMON = ["color", "font-size", "font-weight", "font-family", "line-height"];
const BOX = ["background-color", "border-radius", "border-top-width", "border-top-color"];
export const measure = (page, parts) => page.evaluate(([parts, COMMON, BOX]) => {
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; };
  return Object.fromEntries(parts.map(([name, selector, how]) => {
    const all = [...document.querySelectorAll(selector)].filter(seen).slice(0, how?.first ?? 1);
    const read = (e) => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return { box: [r.x, r.y, r.width, r.height].map(Math.round), ...Object.fromEntries((how?.only === "box" ? [] : how?.only === "area" ? BOX : [...COMMON, ...BOX]).filter((p) => !(p === "border-top-color" && s.borderTopWidth === "0px") && !(how?.not ?? []).includes(p)).map((p) => [p, s.getPropertyValue(p)])) };
    };
    // How many are drawn below the window is up to the page.
    return [name, all.map(read).filter((m) => m.box[1] < window.innerHeight)];
  }));
}, [parts, COMMON, BOX]);

const SHELL = [
  ["sidebar", ".app-nav", { only: "area" }], ["group title", ".app-nav__group-title", { first: 3 }], ["entries", ".app-nav button[id^=sidebar-]", { first: 13 }],
  ["header", ".header", { only: "area" }], ["search", ".header-search-box"], ["header buttons", ".header button.setting-icon-container, .header .setting-icon-container", { first: 2, only: "box" }], ["import", ".import-from-local", { only: "area" }],
  ["heading", ".book-list-header h1"], ["count", ".book-list-header p"], ["filters", ".book-list-filters button", { first: 4 }], ["view", ".book-list-view", { only: "area" }], ["view buttons", ".book-list-view button", { first: 3, only: "area" }], ["size", ".book-card-scale-slider", { only: "box" }],
];
const ITEMS = {
  card: [["books", ".book-list-item", { first: 9, only: "box" }], ["covers", ".book-item-cover", { first: 9, only: "area" }], ["titles", ".book-item-title", { first: 5 }], ["authors", ".book-item-author", { first: 5 }], ["progress", ".book-list-item .book-progress", { first: 5 }], ["dots", ".book-more-action", { first: 5, only: "box" }]],
  list: [["books", ".book-list-item-container", { first: 6, only: "area" }], ["covers", ".book-item-list-cover", { first: 6, only: "area" }], ["progress", ".book-list-item-container .book-progress", { first: 5, not: ["font-family"] }], ["dots", ".book-more-action", { first: 5, only: "box" }]],
  cover: [["books", ".book-list-cover-item", { first: 6, only: "area" }], ["covers", ".book-cover-item-cover", { first: 6, only: "area" }], ["titles", ".book-cover-item-title", { first: 5 }], ["authors", ".book-cover-item-author", { first: 5 }], ["text", ".book-cover-item-desc", { first: 2 }], ["progress", ".book-list-cover-item .book-progress", { first: 5 }], ["dots", ".book-more-action", { first: 5, only: "box" }]],
};
const open = (app, view, more = {}, hash = "manager/home") => app.open(hash, { ...more, config: { bookCollection: {}, topBooks: [key(2)], ...more.config }, reader: { viewMode: view, bookSortCode: '{"sort":3,"order":1}', appSkin: "light", ...more.reader } });
const look = (name, view, more, extra = []) => ({ name: `look: ${name}`, slack: 2, run: async (app) => { await open(app, view, more, more?.hash); await app.page.mouse.move(700, 4); await app.page.evaluate(() => document.fonts.ready); await app.idle(200); return measure(app.page, [...(more?.shell === false ? [] : SHELL), ...ITEMS[view], ...extra].filter(([part]) => !more?.without?.includes(part))); } });

const SETTINGS = [
  ["window", ".setting-dialog-container", { only: "area" }], ["list", ".setting-dialog-sidebar", { only: "area" }], ["sections", ".setting-dialog-sidebar-item", { first: 12 }],
  ["heading", ".setting-dialog-main-title"], ["page", ".setting-dialog-info", { only: "box" }], ["rows", ".setting-section--general .setting-dialog-new-title", { first: 5 }], ["switches", ".setting-dialog-info [role=switch]", { first: 4, only: "area" }],
];

export const looks = [
  look("cards", "card", { width: 1250 }),
  look("cards, wide window", "card", { width: 1600, height: 900 }),
  look("cards, night", "card", { reader: { appSkin: "night" } }),
  look("cards, tablet", "card", { width: 900 }),
  // The sync button is back there (see fixes.mjs), which makes the field narrower.
  look("cards, phone", "card", { width: 390, height: 800, without: ["search", "header buttons"] }),
  look("cards, larger", "card", { shell: false, reader: { cardScale: "1.5" } }),
  look("cards, whole covers", "card", { shell: false, reader: { isDisableCrop: "yes" } }),
  look("cards, with a spine", "card", { shell: false, reader: { isEnableBookSpine: "yes" } }),
  look("list", "list", { width: 1250 }),
  look("list, night", "list", { shell: false, reader: { appSkin: "night" } }),
  look("list, phone", "list", { shell: false, width: 390, height: 800 }),
  look("covers", "cover", { width: 1250 }),
  look("covers, night", "cover", { shell: false, reader: { appSkin: "night" } }),
  look("covers, phone", "cover", { shell: false, width: 390, height: 800 }),
  look("narrow sidebar", "card", { reader: { isCollapsed: "yes" } }),
  look("trash", "card", { hash: "manager/trash" }),
  {
    name: "look: chosen and pointed at", slack: 2, run: async (app) => {
      const out = {};
      for (const [view, cover] of [["card", ".book-item-cover"], ["list", ".book-item-list-cover"], ["cover", ".book-cover-item-cover"]]) {
        await open(app, view); await app.item("Amber River").hover(); await app.idle(300);
        out[view] = await app.item("Amber River").locator(".book-selected-icon").evaluate((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { size: [r.width, r.height].map(Math.round), background: s.backgroundColor, border: s.borderTopColor, name: e.getAttribute("aria-label"), pressed: e.getAttribute("aria-pressed") }; });
        await app.item("Amber River").locator(".book-selected-icon").click(); await app.page.mouse.move(700, 4); await app.idle(300);
        out[`${view}, chosen`] = await app.item("Amber River").evaluate((e, cover) => { const c = e.querySelector(cover), b = e.querySelector(".book-selected-icon"), s = getComputedStyle(b); return { is: e.classList.contains("is-selected"), background: getComputedStyle(e).backgroundColor, shadow: getComputedStyle(c).boxShadow, outline: ((o) => (o.outlineStyle === "none" ? "none" : [o.outlineWidth, o.outlineStyle, o.outlineColor].join(" ")))(getComputedStyle(c)), tick: s.backgroundColor, pressed: b.getAttribute("aria-pressed") }; }, cover);
      }
      return out;
    },
  },
  { name: "look: settings, phone", slack: 2, run: async (app) => { await app.open("manager/home", { width: 390, height: 800, reader: { appSkin: "light" } }); await app.page.evaluate(() => window.compat.store.getState().handleSetting(true)); await app.idle(300); const list = await measure(app.page, SETTINGS); await app.page.locator(".setting-dialog-sidebar-item").first().click(); await app.idle(200); return { list, page: await measure(app.page, SETTINGS) }; } },
  ...["general", "appearance", "shortcut", "data"].flatMap((mode) => [["day", {}], ["night", { reader: { appSkin: "night" } }], ["narrow", { width: 800 }]].filter(([v]) => mode === "general" || v === "day").map(([v, more]) => ({ name: `look: settings, ${mode}, ${v}`, slack: 2, run: async (app) => { await openSetting(app, mode, { ...more, reader: { appSkin: "light", ...more.reader } }); await app.page.mouse.move(2, 2); await app.idle(200); return measure(app.page, SETTINGS); } }))),
];
