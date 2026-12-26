/** Runs in the app's page: helpers for the steps in steps.mjs. */
export const installHelpers = async ({ lib, mode, where }) => {
  const at = (path) => import(/* @vite-ignore */ path);
  const core = await at("/src/utils/core/index.ts");
  const pick = async (path, name = "default") => (await at(path))[name];
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const hash = async (data) => {
    if (data === null || data === undefined) return null;
    const buf = data instanceof Blob ? await data.arrayBuffer() : typeof data === "string" ? new TextEncoder().encode(data) : data;
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
    return `${buf.byteLength}:${[...d].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  };
  // The app's own IndexedDB store, read directly rather than through localforage.
  const idb = (how, use) => new Promise((done, fail) => {
    const open = indexedDB.open("localforage");
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("keyvaluepairs", how), req = use(tx.objectStore("keyvaluepairs"));
      tx.oncomplete = () => (open.result.close(), done(req.result));
      tx.onerror = () => fail(tx.error);
    };
  });
  const forage = {
    getItem: (k) => idb("readonly", (s) => s.get(k)),
    keys: () => idb("readonly", (s) => s.getAllKeys()),
    clear: () => idb("readwrite", (s) => s.clear()),
  };
  const root = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("library", { create: true });
  const c = (window.compat = {
    lib, mode, core, hash, bytes, root,
    C: core.ConfigService,
    D: await pick(where.database),
    T: await pick(where.token),
    Book: await pick(where.book),
    Cover: await pick(where.cover),
    Config: await pick(where.config),
    Bg: await pick(where.background),
    Font: await pick(where.font),
    local: await at(where.local),
    backup: await at(where.backup),
    restore: await at(where.restore),
    exp: await at(where.exports),
    imp: await at(where.imports),
    fileCommon: await at(where.upgrade),
    common: Object.assign({}, ...(await Promise.all(where.common.map(at)))),
    store: await pick("/src/store/useAppStore.ts", "useAppStore"),
    forage,
    async dialogsGone() {
      for (let i = 0; i < 60 && document.querySelector(".vex"); i++) await new Promise((r) => setTimeout(r, 50));
    },
    copy: (x) => JSON.parse(JSON.stringify(x)),
    /** Every file in the library folder: path -> size and checksum. */
    async folder(dir, path = "") {
      const out = {};
      for await (const [name, h] of (dir ||= await root()).entries()) {
        if (h.kind === "directory") Object.assign(out, await c.folder(h, `${path}${name}/`));
        // Database files carry nothing but their rows, read by table().
        else out[path + name] = name.endsWith(".db") ? "db" : await hash(await h.getFile());
      }
      return Object.fromEntries(Object.entries(out).sort());
    },
    /** Rows and columns of a database file, read without the app's code. */
    async rows(data) {
      const SQL = await window.initSqlJs({ locateFile: (f) => `./lib/sqljs-wasm/${f}` });
      const db = new SQL.Database(new Uint8Array(data));
      const out = {};
      for (const [name] of db.exec("select name from sqlite_master where type='table'")[0]?.values || []) {
        const cols = db.exec(`pragma table_info(${name})`)[0].values.map((v) => `${v[1]} ${v[2]}`);
        const st = db.prepare(`select * from ${name}`), rows = [];
        while (st.step()) rows.push(st.getAsObject());
        out[name] = { cols, rows };
        st.free();
      }
      db.close();
      return out;
    },
    /** The raw stored form of a table in this mode. */
    async table(name) {
      if (mode === "browser") return (await c.forage.getItem(name)) ?? null;
      try {
        const f = await (await (await root()).getDirectoryHandle("config")).getFileHandle(`${name}.db`);
        return c.rows(await (await f.getFile()).arrayBuffer());
      } catch (e) { if (e.name === "NotFoundError") return null; throw e; }
    },
    /** What was marked for sync since the last call. */
    stamps() {
      const all = c.C.getAllSyncRecord();
      c.C.setAllSyncRecord({});
      return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.operation]).sort());
    },
    async wipe() {
      const keep = { isUseLocal: mode === "folder" ? "yes" : "no", fingerPrint: "f".repeat(32), isUpgradedConfig: "yes", isNewUser: "no" };
      localStorage.clear();
      for (const [k, v] of Object.entries(keep)) c.C.setItem(k, v);
      await c.forage.clear();
      const r = await root();
      for await (const name of r.keys()) await r.removeEntry(name, { recursive: true });
    },
    /** Puts the whole made-up library in place through the app's own code. */
    async seed({ media = true } = {}) {
      await c.wipe();
      for (const [k, v] of Object.entries(lib.config)) c.C.setItem(k, v);
      for (const b of c.copy(lib.books)) {
        if (lib.files[b.key]) await c.Book.addBook(b.key, b.format.toLowerCase(), bytes(lib.files[b.key]).buffer);
        await c.Cover.addCover(b);
      }
      for (const t of ["books", "notes", "bookmarks", "words", "plugins"]) await c.D.saveAllRecords(c.copy(lib[t]), t);
      if (media) {
        await c.Bg.saveImage("bg1", lib.images.png);
        c.Bg.saveImageMeta("bg1", { name: "Sky", extension: "png", textColor: "#111111", backgroundColor: "#eeeeee" });
        c.Bg.addImageId("bg1");
        await c.Font.saveFont("My_Font", bytes(lib.font).buffer, "ttf");
        c.Font.saveFontMeta("My_Font", { label: "My Font", value: "My_Font", type: "ttf" });
        c.Font.addFontId("My_Font");
      }
      c.stamps();
    },
    /** All tables, files and settings, in a form that is the same in both modes where it should be. */
    async everything() {
      const out = { config: Object.fromEntries(Object.entries({ ...localStorage }).filter(([k]) => k !== "syncRecord" && !k.startsWith("i18n")).sort()) };
      for (const t of ["books", "notes", "bookmarks", "words", "plugins"]) out[t] = await c.D.getAllRecords(t);
      for (const b of out.books) b.cover = b.cover ? await hash(b.cover) : "";
      out.files = {};
      for (const b of out.books) out.files[b.key] = await hash(await c.Book.fetchBook(b.key, b.format.toLowerCase(), true, b.path));
      out.covers = {};
      for (const b of out.books) {
        const url = await c.Cover.getCover(b);
        const answer = url && await fetch(url);
        // The dev server answers with the app's page for a picture that isn't there.
        out.covers[b.key] = !url ? null : /html/.test(answer.headers.get("content-type")) ? "no picture" : await hash(await answer.arrayBuffer());
      }
      if (mode === "folder") out.folder = await c.folder();
      else out.keys = (await c.forage.keys()).sort();
      return out;
    },
  });
};
