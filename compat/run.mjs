/**
 * Compares the app's files-and-data code with what it did before it was
 * rewritten. See README.md.
 */
import { chromium } from "@playwright/test";
import JSZip from "jszip";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { installHelpers } from "./inPage.mjs";
import { makeLibrary, NOW } from "./library.mjs";
import * as all from "./steps.mjs";
import { flowSteps } from "./flows.mjs";
import { WHERE } from "./where.mjs";
import { fixSteps } from "./fixes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const write = args.includes("--write");
const url = option("url", "http://127.0.0.1:3000");
const samples = option("samples", join(here, "samples"));
const modes = option("mode", "browser,folder").split(",");
const lib = await makeLibrary();

const digest = (b) => `${b.length}:${createHash("sha256").update(b).digest("hex").slice(0, 16)}`;
/** A plain CSV reader, so that quoting may differ but the values may not. */
const readCsv = (text) => {
  const rows = [[""]];
  let quoted = false;
  for (let i = text.startsWith("\ufeff") ? 1 : 0; i < text.length; i++) {
    const ch = text[i], row = rows.at(-1);
    if (quoted) { if (ch !== '"') row[row.length - 1] += ch; else if (text[i + 1] === '"') { row[row.length - 1] += ch; i++; } else quoted = false; }
    else if (ch === '"' && row.at(-1) === "") quoted = true;
    else if (ch === ",") row.push("");
    else if (ch === "\n") rows.push([""]);
    else if (ch !== "\r") row[row.length - 1] += ch;
  }
  return { bom: text.startsWith("\ufeff"), rows: rows.filter((r) => r.length > 1) };
};
const readPdf = (page, data) => page.evaluate(async (b64) => {
  const doc = await window.PDFLib.PDFDocument.load(b64);
  return { pages: doc.getPageCount(), size: doc.getPages().map((p) => [p.getWidth(), p.getHeight()]) };
}, data.toString("base64"));

const readFile = async (page, name, data) => {
  const ext = name.split(".").pop();
  if (ext === "zip") {
    const zip = await JSZip.loadAsync(data), out = {};
    for (const f of Object.values(zip.files)) if (!f.dir) out[f.name] = await readFile(page, f.name, await f.async("nodebuffer"));
    return Object.fromEntries(Object.entries(out).sort());
  }
  if (ext === "db") return page.evaluate((b) => window.compat.rows(window.compat.bytes(b)), data.toString("base64"));
  if (ext === "csv") return readCsv(data.toString());
  if (ext === "json") return JSON.parse(data.toString());
  if (ext === "pdf") return readPdf(page, data);
  // Only what the reader sees; how the page is built and styled may differ.
  if (ext === "html") return page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "text/html");
    doc.querySelectorAll("br").forEach((b) => b.replaceWith(" "));
    return { title: doc.title, charset: !!doc.querySelector("meta[charset]"), text: doc.body.textContent.replace(/\s+/g, "") };
  }, data.toString());
  if (["md"].includes(ext) || (ext === "txt" && /Highlight|Note|^all|_|Garden/.test(name))) return data.toString();
  return digest(data);
};

const sort = (v) => Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v;
const differences = (a, b, path = "", out = []) => {
  if (out.length > 12 || JSON.stringify(sort(a)) === JSON.stringify(sort(b))) return out;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], `${path}/${k}`, out);
  else out.push(`${path || "/"}: expected ${JSON.stringify(a)?.slice(0, 200)}, got ${JSON.stringify(b)?.slice(0, 200)}`);
  return out;
};

const start = async (mode) => {
  const profile = mkdtempSync(join(tmpdir(), "compat-"));
  const ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1250, height: 760 }, timezoneId: "UTC", locale: "en-US", acceptDownloads: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  await ctx.addInitScript(() => {
    // Saved files are caught here: Chromium drops some when many come quickly.
    const blobs = new Map(), make = URL.createObjectURL.bind(URL), send = HTMLAnchorElement.prototype.dispatchEvent, press = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (b) => { const u = make(b); blobs.set(u, b); return u; };
    window.savedFiles = [];
    const keep = (a) => a.download && blobs.has(a.href) && window.savedFiles.push({ name: a.download, blob: blobs.get(a.href) });
    HTMLAnchorElement.prototype.click = function () { if (!keep(this)) press.call(this); };
    HTMLAnchorElement.prototype.dispatchEvent = function (e) { return e.type === "click" && keep(this) ? true : send.call(this, e); };
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("library", { create: true });
  });
  const page = ctx.pages()[0];
  const errors = [];
  let now = "";
  page.on("pageerror", (e) => errors.push(`${now}: ${e.stack?.split("\n").slice(0, 3).join(" ") ?? e.message}`));
  await page.clock.setFixedTime(NOW);
  const open = async (hash = "#/manager/home") => {
    await page.goto("about:blank");
    await page.goto(`${url}/${hash}`);
    await page.locator("#import-book-box").first().waitFor({ state: "attached" });
    await page.evaluate(installHelpers, { lib, mode, where: WHERE });
    await page.evaluate(() => {
      const c = window.compat, seen = [];
      const note = () => document.querySelectorAll("[role=status]").forEach((n) => { const t = n.textContent.trim(); if (t && seen.at(-1) !== t && !seen.includes(t)) seen.push(t); });
      new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true });
      c.toasts = () => { note(); return seen.splice(0).filter((t) => !/^(Importing|Downloading|Restoring)/.test(t)); };
      c.sign = async (text) => {
        const secret = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("f".repeat(32))))));
        const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      };
    });
  };
  /** The file the app gave the user since the last call. */
  const saved = async () => {
    const got = await page.evaluate(async () => {
      for (let i = 0; i < 100 && !window.savedFiles.length; i++) await new Promise((r) => setTimeout(r, 50));
      const [f] = window.savedFiles.splice(0);
      if (!f) return null;
      const text = await window.compat.Cover.blobToBase64(f.blob);
      return { name: f.name, type: f.blob.type, data: text.split("base64,")[1] || "" };
    });
    if (!got) throw new Error("no file was saved");
    return { ...got, data: Buffer.from(got.data, "base64") };
  };
  await open();
  if (mode === "folder") await page.evaluate(() => window.compat.local.LocalFileManager.requestDirectoryAccess().then(() => 1));
  await page.evaluate(() => window.compat.wipe());
  return { ctx, page, open, saved, starting: (name) => { now = name; }, errors, mode, lib, samples, write, readFile: (n, d) => readFile(page, n, d), close: async () => { await ctx.close(); rmSync(profile, { recursive: true, force: true }); } };
};

const inPage = (app, s) => app.page.evaluate(({ code, args }) => (0, eval)(`(${code})`)(window.compat, args), { code: s.run.toString(), args: s.args });
const runStep = async (app, s) => {
  if (s.reset) await app.page.evaluate(() => window.compat.seed());
  if (s.flow) return s.flow(app);
  const answer = await inPage(app, s);
  if (!s.download) return answer;
  const { name, type, data } = await app.saved();
  if (write && s.name === "save a backup") { mkdirSync(samples, { recursive: true }); writeFileSync(join(samples, `backup-${app.mode}.zip`), data); }
  return { answer, name, type, content: await app.readFile(name, data) };
};

let bad = 0, count = 0;
const runMode = async (mode, only = option("only", "")) => {
  const path = join(here, "expected", `${mode}.json`), expected = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {}, got = {};
  const steps = [...all.storageSteps, ...all.bookSteps, ...all.helperSteps, ...all.exportSteps, ...flowSteps, ...fixSteps].filter((s) => (!s.modes || s.modes.includes(mode)) && s.name.includes(only));
  const app = await start(mode);
  for (const s of steps) {
    let value;
    const t0 = performance.now();
    app.starting(s.name);
    try { value = await Promise.race([runStep(app, s), new Promise((_, fail) => setTimeout(() => fail(new Error("took too long")), 25000))]); } catch (e) { value = { threw: e.message.split("\n")[0].slice(0, 300) }; }
    value = JSON.parse(JSON.stringify(value ?? null));
    count++;
    if (args.includes("--times")) console.log(`${Math.round(performance.now() - t0)} ms  ${s.name}`);
    if (s.check) {
      // New behaviour that the old code did not have.
      const problem = value?.threw || s.check(value, app);
      if (problem) { if (!write) bad++; console.log(`FAIL [${mode}] ${s.name}\n     ${problem}`); }
      continue;
    }
    got[s.name] = value;
    if (write) { if (value?.threw) console.log(`THREW [${mode}] ${s.name}: ${value.threw}`); continue; }
    const diff = s.name in expected ? differences(expected[s.name], value) : ["no expected result saved"];
    if (diff.length) { bad++; console.log(`FAIL [${mode}] ${s.name}\n     ${diff.join("\n     ")}`); }
  }
  if (app.errors.length) { bad++; console.log(`FAIL [${mode}] page errors\n     ${app.errors.join("\n     ")}`); }
  await app.close();
  if (write) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(only ? { ...expected, ...got } : got, null, 1) + "\n"); }
};
// The restore steps need the sample backups, so those are made first.
if (write) await Promise.all(modes.map((m) => runMode(m, "save a backup")));
await Promise.all(modes.map((m) => runMode(m)));
console.log(write ? `${count} steps saved` : `${count} steps, ${bad} failed`);
process.exit(bad ? 1 : 0);
