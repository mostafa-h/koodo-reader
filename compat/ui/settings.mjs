/**
 * What the settings window did before the rewrite
 * (docs/rewrite/phase-4-settings-and-dialogs.md). Results are in expected.json.
 */
import { readFileSync } from "node:fs";
import { key } from "./library.mjs";

const step = (name, run, more) => ({ name: `settings: ${name}`, run, ...more });
export const SECTIONS = ["general", "reading", "appearance", "shortcut", "data", "sync", "about", "ai", "background", "font", "chapter", "text"];
export const info = (app) => app.page.locator(".setting-dialog-info");
export const row = (app, title) => info(app).locator(".setting-dialog-new-title").filter({ hasText: new RegExp(`^\\s*${title}`) }).first();
export const press = async (app, text, within = info(app)) => { await within.getByText(text, { exact: true }).first().click(); await app.idle(150); };
/** Opens a section over the library. */
export const openSetting = async (app, mode, options) => {
  await app.open("manager/home", options);
  await app.page.evaluate((mode) => { const s = window.compat.store.getState(); s.handleSettingMode(mode); s.handleSetting(true); }, mode);
  await info(app).waitFor(); await app.idle(200);
};
export const toggle = async (app, title) => { await info(app).getByRole("switch", { name: title, exact: true }).click(); await app.idle(60); };
const lines = async (at) => (await at.innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
/** Every line of the old text must still be there, wherever it is now. */
const contains = (old, now) => { const all = now.join(" ").replace(/\s+/g, " "); return old.filter((l) => !all.includes(l.replace(/\s+/g, " "))).map((l) => `missing: ${l}`); };
const options = (select) => select.locator("option").evaluateAll((l) => l.map((o) => [o.value, o.textContent]));
/** Answers a small window: fills its fields in order and presses a button. */
export const answer = async (app, button, values = []) => {
  const vex = app.page.locator(".vex").last(); await vex.waitFor();
  const fields = vex.locator("input[type=text], input[type=password], textarea"), n = await fields.count();
  const seen = await fields.evaluateAll((l) => l.map((f) => [f.name, f.placeholder, f.value]));
  for (let i = 0; i < Math.min(n, values.length); i++) await fields.nth(i).fill(values[i]);
  await vex.getByText(button, { exact: true }).click(); await app.idle(500);
  return seen;
};
/** The answer of a server that isn't there. */
export const server = async (app, address, reply, status = 200) => { const asked = []; await app.page.route(address, async (route) => { const r = route.request(); if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); const h = r.headers(); asked.push([r.method(), r.url(), h.authorization ?? h["x-api-key"] ?? "", r.postData() ?? ""]); await route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: typeof reply === "string" ? reply : JSON.stringify(reply) }); }); return asked; };

const SWITCHES = {
  general: [["Disable trash bin", "isDisableTrashBin"], ["Hide books already added to the shelf", "isHideShelfBook"], ["Delete book from shelf also deleting book itself", "isDeleteShelfBook"], ["Export books with original name", "isExportOriginalName"], ["Disable AI features", "isDisableAI"], ["Use file name as book title", "isUseOriginalName"]],
  reading: [["Turn on touch screen mode", "isTouch"], ["Prevent accidental trigger", "isPreventTrigger"], ["Disable automatically scroll to the bottom of the AI chat", "isManualScroll"], ["Auto open last read book", "isOpenBook"], ["No popup when selecting texts", "isDisablePopup"], ["Disable auto scroll to next or previous chapter", "isDisableAutoScroll"], ["Overwrite the default link style in the book", "isOverwriteLink"], ["Overwrite the default text style in the book", "isOverwriteText"], ["Overwrite the default background style in the book", "isOverwriteBackground"]],
  appearance: [["Don't use first page as PDF cover", "isDisablePDFCover"], ["Don't crop book cover", "isDisableCrop"], ["Show number of books in each shelf", "isShowShelfBookCount"], ["Enable simulated book cover", "isEnableBookSpine"]],
};
const AI = { "1700": { key: "1700", displayName: "My model", config: { endpoint: "https://ai.test/v1", modelName: "My model", modelId: "m-1", apiKey: "secret", providerId: "openai", providerName: "OpenAI", isCustomAIRequestParams: false, customAIRequestParams: "" } } };
const FONT = readFileSync(new URL("../../node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff", import.meta.url));
const png = (app) => Buffer.from(app.lib.images.png.split(",")[1], "base64");
const pickFile = (app, accept, file) => info(app).locator(`input[type=file][accept="${accept}"]`).setInputFiles(file);
const keyRow = (app, title) => app.page.locator(".shortcut-setting-row").filter({ hasText: new RegExp(`^\\s*${title}`) });
/** Records keys for a chip or a new one. */
export const chips = (app, title) => keyRow(app, title).locator(".shortcut-chip");
export const addKeys = async (app, title, keys) => { await keyRow(app, title).getByText("Customize", { exact: true }).click(); await app.idle(80); await app.page.keyboard.press(keys); await app.idle(80); };
const bindings = async (app, action) => JSON.parse((await app.reader("shortcutConfig")) || "{}")[action];
const chosen = (app, cls) => info(app).locator(cls).evaluateAll((l) => l.map((e) => e.textContent.trim()));

const window_ = [
  step("window: sections and their order", async (app) => {
    await openSetting(app, "general");
    const out = { list: await app.page.locator(".setting-dialog-sidebar-item").allInnerTexts(), groups: await app.page.locator(".setting-dialog-sidebar").getByText(/^(Preferences|Content and tools)$/i).count(), headings: [] };
    for (const label of out.list) { await app.page.locator(".setting-dialog-sidebar-item").filter({ has: app.page.getByText(label, { exact: true }) }).click(); await app.idle(120); out.headings.push([await app.page.locator("#setting-dialog-heading").innerText(), await app.store("manager.settingMode"), await app.page.locator(".setting-dialog-sidebar-item[aria-current=page]").innerText()]); }
    return out;
  }),
  ...SECTIONS.map((mode) => step(`text: ${mode}`, async (app) => { await openSetting(app, mode, { config: { aiModelConfig: AI } }); await app.idle(300); return lines(info(app)); }, { compare: contains })),
  step("window: closing", async (app) => {
    const out = {};
    for (const how of ["cross", "escape"]) { await openSetting(app, "font"); if (how === "cross") await app.page.locator(".setting-dialog-container").getByRole("button", { name: "Close" }).click(); else await app.page.keyboard.press("Escape"); await app.idle(150); out[how] = [await app.page.locator(".setting-dialog-container").count(), await app.store("manager.isSettingOpen"), await app.store("manager.settingMode")]; }
    return out;
  }),
  step("window: Escape closes a question first", async (app) => { await openSetting(app, "data"); await press(app, "Clear", row(app, "Clear all data")); await app.page.locator(".vex").waitFor(); await app.page.keyboard.press("Escape"); await app.idle(1500); return [await app.page.locator(".vex").count(), await app.store("manager.isSettingOpen")]; }),
  step("window: opened from the sidebar, focus returns", async (app) => { await app.open(); const b = app.page.locator(".app-nav").getByText("Settings", { exact: true }); await b.click(); await app.idle(200); const inside = await app.page.evaluate(() => !!document.activeElement.closest(".setting-dialog-container")); await app.page.keyboard.press("Escape"); await app.idle(200); return [inside, await app.page.evaluate(() => document.activeElement.textContent.trim())]; }),
  step("window: a phone shows the list first", async (app) => {
    await app.open("manager/home", { width: 390, height: 800 }); await app.page.evaluate(() => window.compat.store.getState().handleSetting(true)); await app.idle();
    const out = [await info(app).count(), (await app.page.locator(".setting-dialog-sidebar-item").count())];
    await app.page.locator(".setting-dialog-sidebar-item").getByText("About", { exact: true }).click(); await app.idle(); out.push(await app.page.locator("#setting-dialog-heading").innerText(), await app.page.locator(".setting-dialog-sidebar").count());
    await app.page.getByRole("button", { name: "Back" }).click(); await app.idle(); out.push(await info(app).count(), await app.page.locator(".setting-dialog-sidebar").count());
    await app.page.locator(".setting-dialog-container").getByRole("button", { name: "Close" }).click(); await app.idle(); return [...out, await app.store("manager.isSettingOpen")];
  }),
];

const plain = [
  ...Object.entries(SWITCHES).map(([mode, list]) => step(`switches: ${mode}`, async (app) => {
    await openSetting(app, mode, { reader: { [list[0][1]]: "yes" } });
    const out = { before: await info(app).getByRole("switch").evaluateAll((l) => l.map((e) => e.getAttribute("aria-checked"))) };
    for (const [title, name] of list) { await toggle(app, title); const one = await app.reader(name); await toggle(app, title); out[name] = [one, await app.reader(name)]; }
    return { ...out, toasts: await app.toasts() };
  })),
  step("general: language", async (app) => { await openSetting(app, "general"); const s = row(app, "Language").locator("select"), list = await options(s); await s.selectOption("de"); await app.idle(600); const out = { list, stored: await app.reader("lang"), heading: await app.page.locator("#setting-dialog-heading").innerText() }; await info(app).locator("select").first().selectOption("en"); await app.idle(300); return out; }),
  step("general: search engine", async (app) => { await openSetting(app, "general"); const s = row(app, "Default search engine").locator("select"), out = { value: await s.inputValue(), list: await options(s) }; await s.selectOption("bing"); await app.idle(100); return { ...out, stored: await app.reader("searchEngine") }; }),
  step("general: shelf to start on", async (app) => { await openSetting(app, "general"); const s = row(app, "Auto switch to shelf on startup").locator("select"), out = { value: await s.inputValue(), list: await options(s) }; await s.selectOption("To read"); await app.idle(100); return { ...out, stored: await app.reader("startupShelf"), toasts: await app.toasts() }; }),
  step("about: links", async (app) => { await openSetting(app, "about"); const buttons = info(app).getByText("Visit", { exact: true }), n = await buttons.count(); for (let i = 0; i < n; i++) await buttons.nth(i).click(); await app.idle(300); return app.page.evaluate(() => window.opened.splice(0)); }),
];

const appearance = [
  step("appearance: system font", async (app) => { await openSetting(app, "appearance"); const s = row(app, "System font").locator("select"), out = { value: await s.inputValue(), first: (await options(s))[0] }; const other = (await options(s)).find(([v]) => v === "Arial" || v === "Georgia")?.[0] ?? (await options(s))[1]?.[0]; if (other) { await s.selectOption(other); await app.idle(200); out.stored = (await app.reader("systemFont")) === other; await s.selectOption("Built-in font"); await app.idle(200); out.back = await app.reader("systemFont"); } return out; }),
  step("appearance: theme colour", async (app) => { await openSetting(app, "appearance"); const out = { active: await chosen(app, ".active-theme-item"), all: await chosen(app, ".theme-setting-item") }; const gone = app.page.waitForEvent("load"); await info(app).getByText("Red", { exact: true }).click(); await gone; await app.idle(400); out.stored = await app.page.evaluate(() => JSON.parse(localStorage.getItem("readerConfig")).themeColor); return out; }),
  step("appearance: own theme colour", async (app) => { await openSetting(app, "appearance", { reader: { themeColor: "#123456" } }); const out = { active: await chosen(app, ".active-theme-item") }; await press(app, "Custom"); const f = info(app).locator(".color-input-box"); out.value = await f.inputValue(); await f.fill("rgb(1, 2, 3)"); await f.press("Enter"); out.read = await f.inputValue(); const gone = app.page.waitForEvent("load"); await press(app, "Confirm").catch(() => {}); await gone; await app.idle(400); out.stored = await app.page.evaluate(() => JSON.parse(localStorage.getItem("readerConfig")).themeColor); return out; }),
  step("appearance: light, night, system", async (app) => { const out = {}; for (const [label, was] of [["Night mode", "light"], ["Light mode", "night"], ["Follow OS", "night"]]) { await openSetting(app, "appearance", { reader: { appSkin: was, isOSNight: "no" } }); const list = await chosen(app, ".skin-setting-item"), item = info(app).locator(".skin-setting-item").nth({ "Follow OS": 0, "Light mode": 1, "Night mode": 2 }[label]); out.list = list; out[`${label} was`] = await chosen(app, ".active-skin-item"); const gone = app.page.waitForEvent("load"); await item.click(); await gone; await app.idle(400); out[label] = await app.page.evaluate(() => { const r = JSON.parse(localStorage.getItem("readerConfig")); return [r.appSkin, r.backgroundColor, r.textColor]; }); } return out; }),
  ...[["reading aloud", 0, "ttsHighlight"], ["search", 1, "searchHighlight"]].map(([name, n]) => step(`appearance: highlight for ${name}`, async (app) => {
    await openSetting(app, "appearance"); const values = () => app.page.evaluate(() => Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem("readerConfig"))).filter(([k]) => /highlight/i.test(k)))), out = { before: await values() };
    const tabs = info(app).locator(".tts-highlight-style-tabs").nth(n), colours = info(app).locator(".tts-highlight-color-container").nth(n);
    out.styles = await tabs.locator(".tts-highlight-style-tab").evaluateAll((l) => l.map((e) => e.textContent.replace("Aa", "").trim())); await tabs.getByText("Underline", { exact: true }).click(); await app.idle(100); out.style = await values(); await colours.locator(".tts-highlight-color-item").nth(2).click(); await app.idle(100); out.colour = await values(); out.count = await colours.locator(".tts-highlight-color-item").count(); return out;
  })),
  step("appearance: own style sheet", async (app) => { await openSetting(app, "appearance"); const out = [await info(app).locator("textarea").count()]; await toggle(app, "Custom app style"); const box = info(app).locator("textarea"); out.push(await box.getAttribute("placeholder"), await app.reader("isCustomSystemCSS")); await box.fill(".setting-dialog-main-title{letter-spacing:7px}"); await box.blur(); await app.idle(200); const spacing = () => app.page.locator("#setting-dialog-heading").evaluate((e) => getComputedStyle(e).letterSpacing); out.push(await app.reader("customSystemCSS"), await spacing()); await toggle(app, "Custom app style"); await app.idle(200); return [...out, await spacing(), await app.reader("isCustomSystemCSS"), await app.toasts()]; }),
];

const shortcuts = [
  step("shortcuts: the list", async (app) => { await openSetting(app, "shortcut"); return app.page.locator(".shortcut-setting-row").evaluateAll((l) => l.map((r) => [...r.querySelectorAll(".shortcut-chip")].map((c) => c.textContent.trim()))); }),
  step("shortcuts: change, add, remove", async (app) => {
    await openSetting(app, "shortcut"); const out = {};
    await chips(app, "Next page").first().click({ position: { x: 8, y: 8 } }); out.waiting = (await chips(app, "Next page").first().innerText()).trim(); await app.page.keyboard.press("Shift"); await app.page.keyboard.press("Control+Shift+KeyJ"); await app.idle(100); out.changed = await bindings(app, "nextPage");
    await addKeys(app, "Next page", "KeyN"); out.added = await bindings(app, "nextPage"); await chips(app, "Next page").nth(1).locator(".shortcut-chip-remove").click(); await app.idle(100); out.removed = await bindings(app, "nextPage"); return { ...out, toasts: await app.toasts() };
  }),
  step("shortcuts: taken, cancelled, reset", async (app) => {
    await openSetting(app, "shortcut"); const out = {};
    await addKeys(app, "Next page", "ArrowLeft"); out.taken = [await app.toasts(), await chips(app, "Next page").count()]; await app.page.keyboard.press("Escape"); await app.idle(100); out.cancelled = [await chips(app, "Next page").count(), await app.store("manager.isSettingOpen")];
    await addKeys(app, "Next page", "KeyN"); await press(app, "Reset"); return { ...out, reset: await bindings(app, "nextPage"), toasts: await app.toasts() };
  }),
];

const data = [
  step("data: services ask for their keys", async (app) => {
    await openSetting(app, "data"); const out = {}, token = () => app.setting("thirdpartyToken");
    for (const [title, name] of [["Notion", "Auto sync notes and highlights to Notion"], ["Yuque", "Auto sync notes and highlights to Yuque"], ["Readwise", "Auto sync notes and highlights to Readwise"], ["SiYuan", "Auto sync notes and highlights to SiYuan"], ["Eudic", "Auto sync new words to Eudic"], ["AnkiConnect", "Auto sync new words to AnkiConnect"], ["MaiMemo", "Auto sync new words to MaiMemo"]]) {
      await info(app).getByRole("switch", { name, exact: true }).click(); out[title] = { fields: await answer(app, "Confirm", ["one", "two", "three", "four"]), on: await app.reader(`isEnable${{ AnkiConnect: "Anki" }[title] ?? title}Sync`) };
    }
    return { ...out, stored: await token(), toasts: await app.toasts() };
  }),
  step("data: cancelled, empty, off, on again", async (app) => {
    await openSetting(app, "data"); const name = "Auto sync notes and highlights to Notion", sw = info(app).getByRole("switch", { name, exact: true }), state = async () => [await sw.getAttribute("aria-checked"), await app.reader("isEnableNotionSync"), await app.setting("thirdpartyToken")], out = {};
    await sw.click(); await answer(app, "Cancel"); out.cancelled = await state(); await sw.click(); await answer(app, "Confirm", ["one"]); out.half = await state(); await sw.click(); await answer(app, "Confirm", ["one", "two"]); out.on = await state(); await sw.click(); await app.idle(100); out.off = await state(); await sw.click(); out.again = await answer(app, "Confirm"); return { ...out, toasts: await app.toasts() };
  }),
  step("data: exports", async (app) => {
    await openSetting(app, "data"); const saved = () => app.page.evaluate(() => window.savedFiles.splice(0).map((n) => n.replace(/\d{4,}([-_\d]*)/g, "#"))), out = {};
    for (const title of ["Export all notes", "Export all highlights", "Export all dictionary history"]) { const s = row(app, title).locator("select"); out[title] = { list: await options(s), files: [] }; for (const [value] of out[title].list.filter(([v]) => v && v !== "pdf")) { await s.selectOption(value); await app.idle(350); out[title].files.push(...(await saved())); } out[title].after = await s.inputValue(); }
    await press(app, "Export", row(app, "Export all books")); await app.idle(1500); return { ...out, books: await saved(), toasts: await app.toasts() };
  }),
  step("data: nothing to export", async (app) => { await openSetting(app, "data"); await app.page.evaluate(async () => { for (const t of ["books", "notes", "words"]) await window.compat.D.deleteAllRecords(t); }); await press(app, "Export", row(app, "Export all books")); const out = [await app.toasts()]; for (const t of ["Export all notes", "Export all highlights", "Export all dictionary history"]) { await row(app, t).locator("select").selectOption("csv"); await app.idle(200); out.push(await app.toasts()); } return out; }),
  step("data: import notes", async (app) => { await openSetting(app, "data"); const notes = await app.page.evaluate(async () => { const n = await window.compat.D.getAllRecords("notes"); await window.compat.D.deleteRecord(n[0].key, "notes"); return n.length; }); const asked = app.page.waitForEvent("filechooser"); await press(app, "Select", row(app, "Import notes, highlights and dictionary history")); const c = await asked; await c.setFiles([{ name: "notes.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") }]); await app.idle(600); return { notes, toasts: await app.toasts() }; }),
  step("data: clear everything", async (app) => { await openSetting(app, "data"); const go = () => press(app, "Clear", row(app, "Clear all data")), count = () => app.page.evaluate(async () => (await window.compat.D.getAllRecords("books")).length), out = {}; await go(); await answer(app, "Confirm", ["clear"]); out.wrong = [await count(), await app.toasts()]; await go(); await answer(app, "Cancel"); out.cancelled = [await count(), await app.toasts()]; const gone = app.page.waitForEvent("load"); await go(); await answer(app, "Confirm", ["CLEAR"]); await gone; await app.idle(800); out.left = await app.page.evaluate(() => [localStorage.getItem("favoriteBooks"), localStorage.getItem("fingerPrint")]); return out; }),
  step("data: switching the library folder", async (app) => { await openSetting(app, "data"); return row(app, "Switch Library").count(); }),
  step("sync: connect only when filled in", async (app) => { await openSetting(app, "sync"); const b = info(app).getByRole("button", { name: "Connect and sync" }), out = [await b.isDisabled()]; await info(app).getByLabel("WebDAV address").fill("https://dav.test/x"); await info(app).getByLabel("Username").fill("me"); await info(app).getByLabel("Password", { exact: true }).fill("pw"); out.push(await b.isDisabled(), await info(app).getByLabel("Folder").inputValue()); return out; }),
];

const ai = [
  step("ai: add a model by hand", async (app) => {
    await openSetting(app, "ai"); await press(app, "Add new model"); const s = info(app).locator("select").first(), out = { providers: await options(s) }; await s.selectOption("custom"); await app.idle(100); await press(app, "Add"); out.empty = await app.toasts();
    await app.page.locator("#ai-api-key-box").fill(" key "); await app.page.locator("#ai-endpoint-box").fill("https://ai.test/v1/"); await app.page.locator("#ai-model-name-box").fill("My model"); await app.page.locator("#ai-model-id-box").fill("m-1");
    const asked = await server(app, "https://ai.test/**", { choices: [{ message: { content: "OK" } }] }); await press(app, "Test"); await app.idle(400); out.test = [asked, await app.toasts()]; await press(app, "Add"); await app.idle(200);
    const stored = Object.values(await app.setting("aiModelConfig")); return { ...out, stored: stored.map((m) => ({ ...m, key: typeof m.key })), toasts: await app.toasts(), form: await app.page.locator("#ai-endpoint-box").count() };
  }),
  step("ai: models of a provider", async (app) => { const out = {}; for (const [id, address, reply] of [["openai", "https://api.openai.com/**", { data: [{ id: "b" }, { id: "a" }] }], ["anthropic", "https://api.anthropic.com/**", { data: [{ id: "c-1", display_name: "C One" }] }], ["ollama", "http://localhost:11434/**", { data: [{ id: "local" }] }]]) { await openSetting(app, "ai"); await press(app, "Add new model"); await info(app).locator("select").first().selectOption(id); await app.idle(100); if (id === "openai") { await press(app, "Fetch models"); out.without = await app.toasts(); } if (id !== "ollama") await app.page.locator("#ai-api-key-box").fill("key"); const asked = await server(app, address, reply); await press(app, "Fetch models"); await app.idle(400); out[id] = { asked, toasts: await app.toasts(), models: await options(info(app).locator("select").nth(1)) }; await info(app).locator("select").nth(1).selectOption({ index: 1 }); await app.idle(100); out[id].filled = await app.page.evaluate(() => ["endpoint", "model-name", "model-id"].map((n) => document.getElementById(`ai-${n}-box`).value)); await app.page.unrouteAll(); } return out; }),
  step("ai: a server that refuses", async (app) => { await openSetting(app, "ai", { config: { aiModelConfig: AI } }); await press(app, "Edit"); await server(app, "https://ai.test/**", "no", 401); await press(app, "Test"); await app.idle(400); return app.toasts(); }),
  step("ai: change, own parameters", async (app) => { await openSetting(app, "ai", { config: { aiModelConfig: AI } }); await press(app, "Edit"); const out = { shown: await app.page.evaluate(() => ["api-key", "endpoint", "model-name", "model-id"].map((n) => document.getElementById(`ai-${n}-box`).value)) }; await toggle(app, "Custom AI request parameters"); const box = info(app).locator("textarea"); out.preset = await box.inputValue(); for (const bad of ["{", "[1]"]) { await box.fill(bad); await press(app, "Save"); out[bad] = await app.toasts(); } await box.fill('{"a":1}'); await app.page.locator("#ai-model-name-box").fill("Other"); await press(app, "Save"); await app.idle(200); return { ...out, stored: await app.setting("aiModelConfig"), toasts: await app.toasts() }; }),
  step("ai: choose, prompt, delete", async (app) => { await openSetting(app, "ai", { config: { aiModelConfig: AI } }); const s = row(app, "AI assistance model").locator("select"), out = { list: await options(s) }; await s.selectOption("1700"); await app.idle(200); out.chosen = [await app.reader("aiAssistanceModel"), (await app.store("manager.assistants"))?.length, await app.toasts()]; await press(app, "Edit prompt"); out.prompt = (await answer(app, "Confirm", ["Be brief"]))[0][2].length > 20; out.stored = await app.reader("aiAssistancePrompt"); await press(app, "Edit prompt"); out.again = (await answer(app, "Cancel"))[0][2]; await press(app, "Delete"); await app.idle(200); return { ...out, after: [await app.setting("aiModelConfig"), await app.reader("aiAssistanceModel"), await app.toasts()] }; }),
];

export const remove = async (app, name, old) => { const b = app.page.getByRole("button", { name: `Delete: ${name}`, exact: true }); if (await b.count()) await b.first().click(); else await info(app).locator(old).first().click(); await app.idle(200); };
const files = [
  step("background: add, use, clear, delete", async (app) => {
    await openSetting(app, "background"); const out = {}, use = () => app.page.evaluate(() => { const r = JSON.parse(localStorage.getItem("readerConfig")); return [!!r.appBackgroundImage, !!r.readerBackgroundImage, r.textColor ?? "", r.backgroundColor ?? ""]; });
    await pickFile(app, "image/*", { name: "sky.png", mimeType: "image/png", buffer: png(app) }); await info(app).locator("img").first().waitFor(); await app.idle(200); out.added = [await app.toasts(), await info(app).locator("img").count()]; await info(app).locator("img").first().click(); await app.idle(200);
    for (const b of ["Set as app background", "Set as book background", "Clear app background", "Clear book background"]) { await app.page.getByText(b, { exact: true }).click(); await app.idle(300); out[b] = await use(); } await app.page.getByText("Set as app background", { exact: true }).click(); await app.idle(100); await app.page.getByText("Set as book background", { exact: true }).click(); await app.idle(200);
    const close = app.page.getByRole("button", { name: "Close" }).last(); if (await app.page.locator(".background-preview-close").count()) await app.page.locator(".background-preview-close").click(); else await close.click(); await app.idle(200); out.badge = (await info(app).innerText()).includes("App · Reader"); await remove(app, "sky.png", ".background-setting-delete"); return { ...out, deleted: [await use(), await info(app).locator("img").count()], toasts: await app.toasts() };
  }),
  step("font: add, use, clear, delete", async (app) => {
    await openSetting(app, "font"); const out = {}, use = () => app.page.evaluate(() => { const r = JSON.parse(localStorage.getItem("readerConfig")); return [r.systemFont ?? "", r.fontFamily ?? ""]; }), give = (name, buffer) => pickFile(app, ".ttf,.otf,.woff", { name, mimeType: "font/ttf", buffer });
    await give("a.txt", FONT); await app.idle(200); out.other = await app.toasts(); await give("bad.ttf", Buffer.from("no")); await app.idle(300); out.broken = await app.toasts(); await give("My Font.woff", FONT); await app.idle(400); out.added = await app.toasts(); await give("My Font.woff", FONT); await app.idle(300); out.twice = await app.toasts();
    await info(app).getByText("My Font", { exact: true }).click(); await app.idle(500); for (const b of ["Set as app font", "Set as book font", "Clear app font", "Clear book font"]) { await app.page.getByText(b, { exact: true }).click(); await app.idle(250); out[b] = await use(); } await app.page.getByText("Set as app font", { exact: true }).click(); await app.idle(150); await app.page.getByText("Set as book font", { exact: true }).click(); await app.idle(200);
    if (await app.page.locator(".font-preview-close").count()) await app.page.locator(".font-preview-close").click(); else await app.page.getByRole("button", { name: "Close" }).last().click(); await app.idle(200); out.badge = (await info(app).innerText()).includes("App · Reader"); await remove(app, "My Font", ".font-setting-delete"); return { ...out, deleted: await use(), toasts: await app.toasts() };
  }),
];

const rules = [
  step("chapter: own parsers", async (app) => {
    await openSetting(app, "chapter"); const out = {}, name = () => info(app).getByPlaceholder("Please enter parser name"), regex = () => info(app).locator('input[placeholder^="Regex example"]'), stored = async () => [await app.setting("txtParserList"), await app.setting("txtParsers")];
    await press(app, "Add TXT parser"); await press(app, "Add"); await name().fill(" Mine "); await press(app, "Add"); out.empty = await app.toasts(); await regex().fill("^x"); await press(app, "Add"); out.added = [await stored(), await app.toasts()];
    await press(app, "Add TXT parser"); await name().fill("Mine"); await regex().fill("^y"); await press(app, "Add"); out.twice = await app.toasts(); await press(app, "Cancel"); out.form = await name().count(); await press(app, "Edit"); out.shown = [await name().inputValue(), await regex().inputValue()]; await name().fill("Other"); await press(app, "Save"); out.renamed = [await stored(), await app.toasts()]; await press(app, "Delete"); return { ...out, deleted: [await stored(), await app.toasts()] };
  }),
  step("text: add, change, delete", async (app) => {
    await openSetting(app, "text"); const out = {}, pattern = () => info(app).getByPlaceholder("Please enter match pattern"), stored = async () => { const all = await app.setting("textRules"); return (await app.setting("textRuleList") ?? []).map((id) => ({ ...all[id], id: id === all[id].id })); };
    await press(app, "Add replacement rule"); await press(app, "Add"); await pattern().fill("one"); await press(app, "Add"); out.empty = await app.toasts(); await info(app).getByPlaceholder("Please enter replacement").fill("two"); await press(app, "Add");
    await press(app, "Add deletion rule"); await info(app).locator("select").first().selectOption("regex"); await pattern().fill("("); await press(app, "Add"); out.regex = await app.toasts(); await pattern().fill("(a|b)"); out.scopes = (await options(info(app).locator("select").nth(1))).slice(0, 3); await info(app).locator("select").nth(1).selectOption(key(2)); await press(app, "Add");
    await press(app, "Add highlight rule"); await pattern().fill("three"); await info(app).locator(".tts-highlight-style-tab").getByText("Wavy underline", { exact: true }).click(); await info(app).locator(".tts-highlight-color-item").nth(1).click(); await press(app, "Add"); out.stored = await stored(); out.toasts = await app.toasts();
    await info(app).getByText("Edit", { exact: true }).nth(0).click(); await app.idle(100); await pattern().fill("uno"); await press(app, "Save"); await info(app).getByText("Delete", { exact: true }).nth(1).click(); await app.idle(100); return { ...out, after: await stored(), last: await app.toasts() };
  }),
];

export const settings = [...window_, ...plain, ...appearance, ...shortcuts, ...data, ...ai, ...files, ...rules];
