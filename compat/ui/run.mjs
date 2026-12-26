/**
 * Compares the library's pages with what they did before they were rewritten
 * (docs/rewrite/phase-3-library.md). Options as in ../README.md.
 */
import { chromium } from "@playwright/test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { installHelpers } from "../inPage.mjs";
import { IMAGES } from "../library.mjs";
import { WHERE } from "../where.mjs";
import { byKey, makeLibrary } from "./library.mjs";
import { steps } from "./steps.mjs";
import { fixes } from "./fixes.mjs";
import { looks } from "./looks.mjs";
import { settings } from "./settings.mjs";
import { dialogs } from "./dialogs.mjs";
import { reader } from "./reader.mjs";
import { dialogFixes } from "./dialogFixes.mjs";
import { languages } from "./languages.mjs";
import { core } from "./core.mjs";
import { stats } from "./stats.mjs";
import { popups } from "./popups.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const write = args.includes("--write"), source = option("url", "http://127.0.0.1:3000"), only = option("only", ""), workers = Number(option("workers", 5));
const lib = makeLibrary(IMAGES);
const ITEM = ".book-list-item, .book-list-item-container, .book-list-cover-item";

/** Keeps the dev server's files, so that a page loads in a moment. */
const kept = new Map();
const server = createServer(async (req, res) => {
  try {
    if (!kept.has(req.url)) kept.set(req.url, fetch(source + req.url, { headers: { accept: req.headers.accept ?? "*/*" } }).then(async (r) => ({ status: r.status, type: r.headers.get("content-type") ?? "", body: Buffer.from(await r.arrayBuffer()) })));
    const { status, type, body } = await kept.get(req.url);
    res.writeHead(status, { "content-type": type, "cache-control": status === 200 && !type.includes("html") ? "max-age=3600, immutable" : "no-store" }).end(body);
  } catch (e) {
    kept.delete(req.url);
    res.writeHead(502).end(String(e));
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const url = `http://127.0.0.1:${server.address().port}`;

const start = async (timezoneId = "UTC") => {
  const profile = mkdtempSync(join(tmpdir(), "compat-ui-"));
  const ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1250, height: 760 }, timezoneId, locale: "en-US", reducedMotion: "reduce", acceptDownloads: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  await ctx.addInitScript(() => {
    if (location.protocol === "about:") return;
    window.opened = [];
    window.open = (address) => (window.opened.push(String(address).split("#").pop()), null);
    window.savedFiles = [];
    const today = sessionStorage.getItem("testToday");
    if (today) { const Real = Date, off = Real.parse(today) - Real.now(); window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }; }
    const language = sessionStorage.getItem("testLanguage");
    if (language) Object.defineProperty(navigator, "language", { get: () => language });
    // Made-up drops have no entries. "Folder/a.txt" stands for a file in a folder that is read in two goes.
    DataTransferItem.prototype.webkitGetAsEntry = function () {
      const file = this.getAsFile(), [folder, name] = file.name.split("|");
      const entry = (f) => ({ isFile: true, isDirectory: false, name: f.name, file: (done) => done(f) });
      if (!name) return entry(file);
      const left = [[entry(new File([file], name))], [entry(new File([file.slice(0, 20)], `other ${name}`))]];
      return { isFile: false, isDirectory: true, name: folder, createReader: () => ({ readEntries: (done) => setTimeout(() => done(left.shift() ?? []), 5) }) };
    };
    const press = HTMLAnchorElement.prototype.click, send = HTMLAnchorElement.prototype.dispatchEvent;
    const keep = (a) => a.download && window.savedFiles.push(a.download);
    HTMLAnchorElement.prototype.click = function () { if (!keep(this)) press.call(this); };
    HTMLAnchorElement.prototype.dispatchEvent = function (e) { return e.type === "click" && keep(this) ? true : send.call(this, e); };
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("library", { create: true });
  });
  const page = ctx.pages()[0], errors = [];
  page.setDefaultTimeout(6000);
  let now = "";
  page.on("pageerror", (e) => errors.push(`${now}: ${e.message}`));
  const load = async (hash) => {
    await page.goto("about:blank");
    await page.goto(`${url}/#/${hash}`, { waitUntil: "commit" });
    await page.locator(".app-shell").waitFor();
    await page.evaluate(installHelpers, { lib, mode: "browser", where: WHERE });
    await page.evaluate(() => {
      const seen = [];
      let told = 0;
      const note = () => document.querySelectorAll("[role=status]").forEach((n) => { const t = n.textContent.trim(); if (t && !n.closest(".book-list-item-box") && !seen.includes(t)) seen.push(t); });
      new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true });
      window.toasts = () => { note(); const fresh = seen.slice(told); told = seen.length; return fresh; };
    });
  };
  const app = {
    page, ctx, errors, lib, ITEM, url, start,
    starting: (name) => { now = name; },
    /** A fresh library; `config` replaces settings, `reader` single ones. */
    async open(hash = "manager/home", { config = {}, reader = {}, seed = true, width = 1250, height = 760, direct = width < 768 } = {}) {
      await page.setViewportSize({ width, height });
      // Some settings reload the app, and a book saves its place while it is left.
      if (!(await page.evaluate(() => !!window.compat?.fileCommon && !!window.toasts && !location.hash.startsWith("#/read/")))) await load("manager/home");
      if (seed) {
        await page.evaluate(async ({ config, reader }) => {
          const c = window.compat;
          await c.seed({ media: false });
          for (const [k, v] of Object.entries(config)) if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
          for (const [k, v] of Object.entries(reader)) c.C.setReaderConfig(k, v);
        }, { config, reader });
      }
      const id = hash.replace("manager/", "");
      if (direct || id === "dashboard") await load(hash);
      else { await load("manager/dashboard"); await app.idle(200); await app.nav(id).click(); }
      await app.idle();
    },
    load,
    idle: (ms = 350) => page.waitForTimeout(ms),
    item: (name) => page.locator(ITEM).filter({ hasText: name }).first(),
    /** The cover: what a click opens. */
    cover: (name) => app.item(name).locator(".book-item-cover, .book-cover-item-cover, .book-item-list-cover").first(),
    /** Titles in the order shown, scrolled to the end. */
    async titles(end = true) {
      const seen = [], box = page.locator(".book-list-item-box");
      if (!(await box.count())) return null;
      await box.evaluate((b) => { b.scrollTop = 0; });
      await page.waitForTimeout(120);
      for (let i = 0, still = 0; i < 80 && still < 2; i++) {
        const texts = await page.locator(ITEM).evaluateAll((all) => all.map((e) => e.innerText));
        const now = texts.map((t) => Object.values(byKey).filter((n) => t.includes(n)).sort((a, b) => b.length - a.length)[0] ?? `?${t.slice(0, 40)}`);
        now.forEach((n) => { if (!seen.includes(n)) seen.push(n); });
        if (!end) break;
        const moved = await box.evaluate((b) => { const was = b.scrollTop; b.scrollTop += b.clientHeight * 0.6; return b.scrollTop !== was; });
        await page.waitForTimeout(moved ? 60 : 260);
        still = moved ? 0 : still + 1;
      }
      await box.evaluate((b) => { b.scrollTop = 0; });
      await page.waitForTimeout(80);
      return seen;
    },
    /** Heading and the number under it. */
    heading: async () => (await page.locator(".book-list-header").count()) ? page.locator(".book-list-header").evaluate((h) => [h.querySelector("h1")?.textContent.trim(), h.querySelector("p")?.textContent.trim()]) : null,
    where: () => page.evaluate(() => location.hash),
    store: (path) => page.evaluate((p) => p.split(".").reduce((v, k) => v?.[k], window.compat.store.getState()), path),
    setting: (name) => page.evaluate((n) => { const v = localStorage.getItem(n); try { return JSON.parse(v); } catch { return v; } }, name),
    reader: (name) => page.evaluate((n) => window.compat.C.getReaderConfig(n), name),
    names: (keys) => (keys || []).map((k) => byKey[k] ?? k),
    toasts: () => page.evaluate(() => window.toasts()),
    opened: () => page.evaluate(() => window.opened.splice(0).map((u) => u.split("?")[0])),
    nav: (id) => page.locator(`.app-nav [id="sidebar-${id}"]`),
    search: async (text, how = "enter") => {
      await page.locator(".header-search-box").fill(text);
      if (how === "enter") await page.locator(".header-search-box").press("Enter"); else await page.locator(".header-search-text").click();
      await app.idle();
    },
    /** Drags what `from` is onto `to`; "enter" stops before letting go. */
    async drag(from, to, stop = "") {
      const data = await page.evaluateHandle(() => new DataTransfer());
      await from.dispatchEvent("dragstart", { dataTransfer: data });
      for (const type of ["dragenter", "dragover"]) await to.dispatchEvent(type, { dataTransfer: data });
      if (stop) return data;
      await to.dispatchEvent("drop", { dataTransfer: data });
      await page.evaluate(() => document.dispatchEvent(new DragEvent("dragend", { bubbles: true })));
      await app.idle();
      return data;
    },
    async dropFiles(files) {
      const data = await page.evaluateHandle((all) => { const d = new DataTransfer(); all.forEach(([name, text]) => d.items.add(new File([text], name))); return d; }, files);
      await page.locator(".app-shell__main").dispatchEvent("dragenter", { dataTransfer: data });
      await app.idle(100);
      return data;
    },
  };
  await load("manager/home");
  return { ...app, app, close: async () => { await ctx.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };
};

const sort = (v) => Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v;
/** `slack`: how far numbers may be off, for sizes and places. */
const differences = (a, b, slack, path = "", out = []) => {
  if (out.length > 14) return out;
  if (typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= slack) return out;
  if (JSON.stringify(sort(a)) === JSON.stringify(sort(b))) return out;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], slack, `${path}/${k}`, out);
  else out.push(`${path || "/"}: expected ${JSON.stringify(a)?.slice(0, 220)}, got ${JSON.stringify(b)?.slice(0, 220)}`);
  return out;
};

const path = join(here, "expected.json"), expected = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {}, got = {};
const all = [...steps, ...looks, ...fixes, ...settings, ...dialogs, ...reader, ...dialogFixes, ...stats, ...popups, ...languages, ...core].filter((s) => s.name.includes(only));
/** --part=1/3 runs a third of the steps. */
const [part, parts] = option("part", "1/1").split("/").map(Number);
const queue = all.filter((_, i) => i % parts === part - 1), count = queue.length;
let bad = 0;
await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
  const app = await start();
  for (let s; (s = queue.shift()); ) {
    const t0 = performance.now();
    let value;
    app.app.starting(s.name);
    try { value = await Promise.race([s.run(app.app), new Promise((_, fail) => setTimeout(() => fail(new Error("took too long")), 45000))]); } catch (e) { value = { threw: e.message.split("\n").slice(0, 3).join(" ").slice(0, 300) }; }
    value = JSON.parse(JSON.stringify(value ?? null));
    if (args.includes("--times")) console.log(`${Math.round(performance.now() - t0)} ms  ${s.name}`);
    if (args.includes("--show")) console.log(s.name, JSON.stringify(value, null, 1));
    let problems;
    if (s.check) problems = [value?.threw || s.check(value)].filter(Boolean);
    else {
      got[s.name] = value;
      if (write) problems = value?.threw ? [value.threw] : [];
      else problems = s.name in expected ? s.compare ? s.compare(expected[s.name], value) : differences(expected[s.name], value, s.slack ?? 0) : ["no expected result saved"];
    }
    if (problems.length) { bad++; console.log(`FAIL ${s.name}\n     ${problems.join("\n     ")}`); }
  }
  if (app.errors.length) { bad++; console.log(`FAIL page errors\n     ${app.errors.join("\n     ")}`); }
  await app.close();
}));
if (write) { if (!existsSync(path)) writeFileSync(path, "{}"); writeFileSync(path, JSON.stringify(sort(only || parts > 1 ? { ...JSON.parse(readFileSync(path, "utf8")), ...got } : got), null, 1) + "\n"); }
console.log(`${count} steps, ${bad} ${write ? "to look at" : "failed"}`);
process.exit(bad && !write ? 1 : 0);
