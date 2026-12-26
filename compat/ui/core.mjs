/**
 * What the store, the AI requests, the start and the reading aloud rules did
 * before the rewrite (docs/rewrite/phase-6-core.md). Results are in expected.json.
 */
import { key, names, SERIES, EMPTY_SERIES } from "./library.mjs";

const step = (name, run, more) => ({ name: `core: ${name}`, run, ...more });
const state = (app, run, arg) => app.page.evaluate(run, arg);
const short = (keys) => keys.map((k) => (k === SERIES ? "S" : k === EMPTY_SERIES ? "E" : names.findIndex((_, i) => key(i + 1) === k) + 1));

const SORTS = [1, 2, 3, 4, 5, 6, 7];
const sorts = (config = {}) => async (app) => {
  await app.open("manager/home", { config });
  const out = await state(app, async (sorts) => {
    const s = window.compat.store, out = {};
    for (const sort of sorts) for (const order of [1, 2]) {
      s.getState().handleBookSortCode({ sort, order }); window.compat.C.setReaderConfig("bookSortCode", JSON.stringify({ sort, order }));
      await s.getState().handleFetchBooks(); await new Promise((r) => setTimeout(r, 90)); const m = s.getState().manager;
      out[`${sort} ${order}`] = [m.books.map((b) => b.key), m.deletedBooks.map((b) => b.key)];
    }
    return out;
  }, SORTS);
  return Object.fromEntries(Object.entries(out).map(([k, [books, gone]]) => [k, { books: short(books).join(" "), gone: short(gone).join(" ") }]));
};

const stream = (answers) => async (app) => {
  await app.open(); const asked = [], address = "https://ai.test/**"; let reply;
  await app.page.route(address, async (route) => {
    const r = route.request(); if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    asked.push([r.method(), new URL(r.url()).pathname, r.headers().authorization ?? null, r.headers()["content-type"], r.postDataJSON()]);
    return route.fulfill({ status: reply.status ?? 200, headers: { "access-control-allow-origin": "*", "content-type": reply.type ?? "text/event-stream" }, body: reply.body });
  });
  const out = {};
  for (const [name, answer] of Object.entries(answers)) {
    reply = answer; asked.length = 0;
    out[name] = await state(app, async ({ url = "https://ai.test/v1", provider = "openai", key = "k", chat = [], more }) => {
      const { chatStream } = await import("/src/utils/request/common.ts"); const got = [];
      try { return { end: await Promise.race([chatStream(url, provider, key, "m", "Hello", chat, (m) => got.push(m.text), more), new Promise((r) => setTimeout(() => r("never ends"), 3000))]), got }; } catch (e) { return { error: [e instanceof Error, e.message], got }; }
    }, answer.ask ?? {});
    if (answer.ask) out[name].asked = [...asked];
  }
  await app.page.unroute(address);
  return out;
};
const pieces = (...texts) => texts.map((t) => `data: ${typeof t === "string" ? JSON.stringify({ choices: [{ delta: { content: t } }] }) : JSON.stringify(t)}\n\n`).join("");
const DONE = "data: [DONE]\n\n";
const CHAT = [1, 2, 3, 4, 5, 6].map((n) => ({ role: n % 2 ? "user" : "assistant", content: `m${n}` }));

const look = (app) => state(app, () => {
  const root = document.getElementById("root").style, body = document.body;
  return { theme: document.documentElement.dataset.theme, body: getComputedStyle(body).fontFamily.split(",")[0], css: document.getElementById("custom-system-style")?.textContent ?? "", face: (document.getElementById("custom-system-font-style")?.textContent ?? "").replace(/blob:[^"]+/, "blob:").replace(/\s+/g, " ").trim(), root: [root.backgroundColor, root.backgroundImage.slice(0, 9), root.backgroundSize, root.backgroundPosition, root.backgroundAttachment] };
});

export const core = [
  step("sorting the library", sorts()),
  step("sorting, a library without collections", sorts({ bookCollection: "{}", recentBooks: "[]", readingTime: "{}", recordLocation: "{}", deletedBooks: "[]" })),
  step("a broken sort setting", async (app) => { const out = {}; for (const v of ["", "{", "null", '{"sort":3,"order":1}']) { await app.open("manager/home", { reader: { bookSortCode: v, noteSortCode: v } }); await app.load("manager/home"); await app.idle(100); out[v] = [await app.store("manager.bookSortCode"), await app.store("manager.noteSortCode")]; } return out; }),
  step("sorting notes", async (app) => { await app.open(); return state(app, async () => { const s = window.compat.store, out = {}; for (const sort of [1, 2]) for (const order of [1, 2]) { s.getState().handleNoteSortCode({ sort, order }); window.compat.C.setReaderConfig("noteSortCode", JSON.stringify({ sort, order })); await s.getState().handleFetchNotes(); await new Promise((r) => setTimeout(r, 90)); const r = s.getState().reader; const n = (l) => l.map((x) => `${(Number(x.key) - 1710000000000) / 86400000}`).join(" "); out[`${sort} ${order}`] = [n(r.notes), n(r.highlights)]; } return out; }); }),
  step("bookmarks of deleted books", async (app) => { await app.open(); return state(app, async ([a, b]) => { const D = (await import("/src/utils/storage/databaseService.ts")).default; for (const [k, book] of [["1", a], ["2", b], ["3", a]]) await D.saveRecord({ key: k, bookKey: book, label: k, percentage: "0.1", chapter: "", cfi: "{}" }, "bookmarks"); await window.compat.store.getState().handleFetchBookmarks(); await new Promise((r) => setTimeout(r, 90)); const out = window.compat.store.getState().reader.bookmarks.map((m) => m.key); for (const k of ["1", "2", "3"]) await D.deleteRecord(k, "bookmarks"); return out; }, [key(1), key(60)]); }),
  step("what the store starts with", async (app) => { await app.open("manager/home", { reader: { viewMode: "" } }); await app.load("manager/home"); return state(app, () => { const s = window.compat.store.getState(), out = {}; for (const [k, v] of Object.entries(s)) if (typeof v !== "function") out[k] = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, Array.isArray(x) ? `list ${x.length}` : x && typeof x === "object" ? Object.keys(x).sort() : x])); out.handlers = Object.keys(s).filter((k) => typeof s[k] === "function").sort(); return out; }); }),
  step("answers of a model", stream({
    plain: { body: pieces("Hel", "lo") + DONE }, "no end": { body: pieces("a", "b") }, reason: { body: pieces("a", { choices: [{ delta: { content: "b" }, finish_reason: "stop" }] }) },
    thinking: { body: pieces("<think>hm</think>\n\nYes") + DONE }, "split tags": { body: pieces("<th", "ink>a", "b</thi", "nk>", "Yes <think> stays") + DONE }, "a tag that is none": { body: pieces("a <", "b> c <thi", "s>") + DONE },
    broken: { body: "data: {oops\n\n" + pieces("ok") + DONE }, empty: { body: DONE }, inside: { body: pieces("a", { error: { message: "too long" } }) },
    json: { status: 401, type: "application/json", body: '{"error":{"message":"bad key"}}' }, page: { status: 502, type: "text/html", body: "<html>bad</html>" },
  })),
  step("what a model is asked", stream({
    key: { body: DONE, ask: { url: "https://ai.test/v1//", chat: CHAT } }, "no key": { body: DONE, ask: { key: "", provider: "ollama" } }, "other provider": { body: DONE, ask: { provider: "" } },
    own: { body: DONE, ask: { more: { isCustomAIRequestParams: true, customAIRequestParams: '{"top_p":1}' } } }, "own, a list": { body: DONE, ask: { more: { isCustomAIRequestParams: true, customAIRequestParams: "[1]" } } }, "own, broken": { body: DONE, ask: { more: { isCustomAIRequestParams: true, customAIRequestParams: "{" } } },
  })),
  step("a request without a stream", async (app) => { await app.open(); await app.page.route("https://ai.test/**", (r) => r.fulfill({ status: r.request().url().endsWith("bad") ? 404 : 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: r.request().method() + (r.request().postData() ?? "") })); const out = await state(app, async () => { const { aiRequest } = await import("/src/utils/request/common.ts"); return [await aiRequest("https://ai.test/a", "GET", {}, "unused"), await aiRequest("https://ai.test/a", "POST", {}, "body"), await aiRequest("https://ai.test/bad", "GET", {})]; }); await app.page.unroute("https://ai.test/**"); return out; }),
  step("rules for reading aloud", async (app) => { await app.open(); return state(app, async () => { const T = (await import("/src/utils/reader/ttsUtil.ts")).default, out = {}; const r = (type, matchType, pattern, replacement) => ({ type, matchType, pattern, replacement }); for (const [n, rules, text] of [["plain", [r("replace", "plain", "a.b", "$1$&")], "a.b axb"], ["regex", [r("replace", "regex", "(\\w)-(\\w)", "$2$1")], "a-b"], ["delete", [r("delete", "regex", "\\d+"), r("delete", "plain", "(x)")], "1 a (x) 22"], ["broken", [r("delete", "regex", "("), r("delete", "plain", "a")], "abc"], ["other kinds", [r("highlight", "plain", "a")], "abc"], ["in order", [r("replace", "plain", "a", "b"), r("replace", "plain", "b", "c")], "ab"], ["none", [], "abc"], ["empty", [r("delete", "plain", "a")], ""]]) { T.setTextRules(rules); out[n] = T.applyTextRules(text); } T.setTextRules([]); return out; }); }),
  step("the look at the start", async (app) => { const out = {}; for (const [n, reader] of Object.entries({ light: { appSkin: "light" }, night: { appSkin: "night" }, system: { appSkin: "system" }, "font and css": { systemFont: "Georgia", isCustomSystemCSS: "yes", customSystemCSS: "a{color:red}" }, "css off": { systemFont: "", isCustomSystemCSS: "no", customSystemCSS: "a{color:red}" }, clear: { isMergeWord: "yes" }, "picture gone": { isMergeWord: "no", appBackgroundImage: "123" } })) { await app.open("manager/home", { reader }); await app.load("manager/home"); await app.idle(150); out[n] = await look(app); } await app.page.evaluate(() => { for (const k of ["appSkin", "systemFont", "isCustomSystemCSS", "customSystemCSS", "appBackgroundImage"]) window.compat.C.setReaderConfig(k, ""); }); return out; }),
  step("a new user", async (app) => { await app.open(); await app.page.evaluate(() => { localStorage.clear(); }); await app.load("manager/home"); await app.idle(400); return state(app, () => ({ ...Object.fromEntries(["isNewUser", "isUpgradedConfig", "isUpgradedStorage"].map((k) => [k, localStorage.getItem(k)])), version: !!localStorage.getItem("appVersion"), platform: !!localStorage.getItem("appPlatform"), ...Object.fromEntries(["appSkin", "isHideBackground", "isOSNight", "lang"].map((k) => [k, window.compat.C.getReaderConfig(k)])) })); }),
  // New: these fail until the rewrite is done.
  { name: "core: sorting by reading time", run: async (app) => { await app.open("manager/home", { config: { readingTime: { [key(5)]: 60, [key(9)]: 600, [key(2)]: 300 }, bookCollection: {} } }); return state(app, async () => { const s = window.compat.store, out = []; for (const order of [2, 1]) { window.compat.C.setReaderConfig("bookSortCode", JSON.stringify({ sort: 4, order })); await s.getState().handleFetchBooks(); await new Promise((r) => setTimeout(r, 90)); const l = s.getState().manager.books.map((b) => b.key); out.push(order === 2 ? l.slice(0, 3) : l.slice(-3)); } return out; }).then((o) => o.map((l) => short(l).join(" "))); }, check: (got) => (JSON.stringify(got) === '["9 2 5","5 2 9"]' ? "" : `the longest read isn't first: ${JSON.stringify(got)}`) },
  { name: "core: the theme colour is the accent", run: async (app) => {
    const out = {};
    for (const [skin, color] of [["light", "#123456"], ["night", "#123456"], ["light", "#ffe14d"], ["night", "#ffe14d"], ["light", "default"]]) {
      await app.open("manager/home", { reader: { appSkin: skin, themeColor: color, isOpenBook: "yes" } }); await app.load("manager/home"); await app.idle(150);
      await state(app, () => { const s = window.compat.store.getState(); s.handleSettingMode("reading"); s.handleSetting(true); }); await app.idle(250);
      out[`${skin} ${color}`] = await state(app, () => {
        const probe = document.body.appendChild(document.createElement("i")), css = (v) => { probe.style.color = v; return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number); };
        const light = (c) => { const [r, g, b] = c.map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contrast = (a, b) => { const [x, y] = [light(css(a)), light(css(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        const on = document.querySelector(".single-control-switch.is-on"), r = { bg: contrast("var(--accent)", "var(--app-bg)") >= 4.5, panel: contrast("var(--accent)", "var(--surface-1)") >= 4.5, text: contrast("var(--on-accent)", "var(--accent)") >= 4.5, accent: css("var(--accent)").join(), switch: on && getComputedStyle(on).backgroundColor.match(/\d+/g).slice(0, 3).join() === css("var(--accent)").join() };
        probe.remove(); return r;
      });
    }
    await app.page.evaluate(() => { window.compat.C.setReaderConfig("appSkin", "system"); window.compat.C.setReaderConfig("themeColor", "default"); });
    return out;
  }, check: (got) => [...Object.entries(got).flatMap(([n, r]) => ["bg", "panel", "text", "switch"].filter((k) => !r[k]).map((k) => `${n}: ${k}`)), got["light #123456"].accent !== "18,52,86" && "a colour that is readable is used as it is", got["night #ffe14d"].accent !== "255,225,77" && "a light colour is used as it is at night", got["light default"].accent !== "92,107,60" && "default is the app's own green"].filter(Boolean).join("; ") },
];
