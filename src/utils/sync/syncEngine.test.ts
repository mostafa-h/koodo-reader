// @vitest-environment jsdom
/**
 * Two devices syncing through an in-memory WebDAV server.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---- fake storage per device -------------------------------------------
type Device = { local: Record<string, string>; db: Record<string, any[]>; forage: Record<string, any> };
let current: Device;
/** A table that can't be read right now. */
let unreadable = "";
const readRows = (t: string) => {
  if (t === unreadable) throw new Error("The library folder can't be opened");
  return structuredClone(current.db[t] || []);
};
const newDevice = (): Device => ({ local: {}, db: { books: [], notes: [], bookmarks: [], words: [] }, forage: {} });
const use = (device: Device) => {
  current = device;
  localStorage.clear();
  for (const [k, v] of Object.entries(device.local)) localStorage.setItem(k, v);
};
const leave = () => {
  current.local = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    current.local[k] = localStorage.getItem(k)!;
  }
};

vi.mock("localforage", () => ({
  default: {
    getItem: async (k: string) => structuredClone(current.forage[k] ?? null),
    setItem: async (k: string, v: any) => void (current.forage[k] = structuredClone(v)),
    removeItem: async (k: string) => void delete current.forage[k],
  },
}));
vi.mock("../storage/databaseService", () => ({
  default: {
    // Lists show nothing without the folder; sync must not take that as empty.
    getAllRecords: async (t: string) => (t === unreadable ? [] : structuredClone(current.db[t] || [])),
    readAllRecords: async (t: string) => readRows(t),
    rewriteRecords: async (t: string, change: (rows: any[]) => any[]) => {
      const rows = change(readRows(t));
      current.db[t] = structuredClone(rows);
    },
    saveRecord: async () => {},
    deleteRecord: async () => {},
  },
}));

// ---- fake WebDAV server ---------------------------------------------------
const files = new Map<string, { body: string; etag: string }>();
let version = 0;
vi.mock("../opds/httpFetch", () => ({
  httpFetch: async (url: string, init: any) => {
    const path = new URL(url).pathname;
    const h = init.headers || {};
    const file = files.get(path);
    switch (init.method) {
      case "GET":
        return file
          ? new Response(file.body, { status: 200, headers: { ETag: file.etag } })
          : new Response("", { status: 404 });
      case "MKCOL":
        return new Response("", { status: 201 });
      case "PUT":
        if (h["If-Match"] && (!file || file.etag !== h["If-Match"])) return new Response("", { status: 412 });
        if (h["If-None-Match"] === "*" && file) return new Response("", { status: 412 });
        files.set(path, { body: init.body, etag: `"${++version}"` });
        return new Response("", { status: 201 });
    }
    return new Response("", { status: 405 });
  },
}));

import { ConfigService } from "../core";
import { saveSyncSettings, getSyncSettings } from "./syncConfig";
import { resetSyncState, runSync } from "./syncEngine";

const setup = (device: Device, id: string, books: any[]) => {
  use(device);
  device.db.books = books;
  saveSyncSettings({ ...getSyncSettings(), url: "https://dav.test/remote", username: "u", password: "p", deviceId: id, deviceName: id }, true);
  leave();
};
let clock = 1_000_000;
const sync = async (device: Device) => {
  use(device);
  clock += 1000;
  const result = await runSync({ now: () => clock });
  leave();
  return result;
};
const read = <T,>(device: Device, fn: () => T): T => {
  use(device);
  const value = fn();
  leave();
  return value;
};

describe("sync engine", () => {
  let pc: Device, phone: Device;
  beforeEach(() => {
    files.clear();
    pc = newDevice();
    phone = newDevice();
    // Same file, different local keys.
    setup(pc, "pc", [{ key: "pc-1", md5: "aaa", name: "Moby-Dick" }, { key: "pc-2", md5: "bbb", name: "Emma" }]);
    setup(phone, "phone", [{ key: "ph-1", md5: "aaa", name: "Moby-Dick" }]);
  });

  it("moves progress, notes, shelves and favourites to the other device", async () => {
    use(pc);
    ConfigService.setObjectConfig("pc-1", { cfi: "x", percentage: 0.4 }, "recordLocation");
    ConfigService.setListConfig("pc-1", "favoriteBooks");
    ConfigService.setAllMapConfig({ Classics: ["pc-1", "pc-2"] }, "shelfList");
    pc.db.notes = [{ key: "n1", bookKey: "pc-1", text: "Call me Ishmael" }, { key: "n2", bookKey: "pc-2", text: "Emma" }];
    leave();
    expect((await sync(pc)).uploaded).toBeGreaterThan(0);
    await sync(phone);

    expect(read(phone, () => ConfigService.getObjectConfig("ph-1", "recordLocation", {}))).toEqual({ cfi: "x", percentage: 0.4 });
    expect(read(phone, () => ConfigService.getAllListConfig("favoriteBooks"))).toEqual(["ph-1"]);
    expect(read(phone, () => ConfigService.getAllMapConfig("shelfList"))).toEqual({ Classics: ["ph-1"] });
    // Emma's note waits until Emma is on the phone.
    expect(phone.db.notes).toEqual([{ key: "n1", bookKey: "ph-1", text: "Call me Ishmael" }]);

    // The phone changes the shelf; Emma must stay on it for the PC.
    use(phone);
    ConfigService.setAllMapConfig({ Classics: [] }, "shelfList");
    leave();
    await sync(phone);
    await sync(pc);
    expect(read(pc, () => ConfigService.getAllMapConfig("shelfList"))).toEqual({ Classics: ["pc-2"] });

    // Emma arrives on the phone: her note follows.
    phone.db.books.push({ key: "ph-2", md5: "bbb", name: "Emma" });
    await sync(phone);
    expect(phone.db.notes.map((n) => n.key).sort()).toEqual(["n1", "n2"]);
  });

  it("spreads deletions and keeps the newer edit", async () => {
    pc.db.notes = [{ key: "n1", bookKey: "pc-1", text: "one" }];
    await sync(pc);
    await sync(phone);
    phone.db.notes = [];
    await sync(phone);
    await sync(pc);
    expect(pc.db.notes).toEqual([]);

    use(pc);
    ConfigService.setObjectConfig("pc-1", { percentage: 0.1 }, "recordLocation");
    leave();
    await sync(pc);
    use(phone);
    ConfigService.setObjectConfig("ph-1", { percentage: 0.9 }, "recordLocation");
    leave();
    await sync(phone);
    await sync(pc);
    expect(read(pc, () => ConfigService.getObjectConfig("pc-1", "recordLocation", {}))).toEqual({ percentage: 0.9 });
  });

  it.each(["books", "notes", "bookmarks", "words"])(
    "stops, instead of deleting, when the %s can't be read",
    async (table) => {
      pc.db.notes = [{ key: "n1", bookKey: "pc-1", text: "one" }];
      pc.db.bookmarks = [{ key: "m1", bookKey: "pc-1", label: "one" }];
      pc.db.words = [{ key: "w1", bookKey: "pc-1", word: "one" }];
      await sync(pc);
      await sync(phone);
      const onServer = structuredClone([...files]);
      const onPc = structuredClone(pc.db);

      unreadable = table;
      await expect(sync(pc)).rejects.toThrow().finally(() => (unreadable = ""));
      expect([...files]).toEqual(onServer);
      expect(pc.db).toEqual(onPc);

      await sync(pc);
      await sync(phone);
      expect(phone.db.notes.map((n) => n.key)).toEqual(["n1"]);
      expect(phone.db.bookmarks.map((m) => m.key)).toEqual(["m1"]);
      expect(phone.db.words.map((w) => w.key)).toEqual(["w1"]);
    }
  );

  it("adds up reading time without counting it twice", async () => {
    use(pc);
    ConfigService.setAllObjectConfig({ "pc-1": 600 }, "readingTime");
    ConfigService.setAllMapConfig({ "2026-12-01": ["pc-1-600"] }, "readingStats");
    leave();
    use(phone);
    ConfigService.setAllObjectConfig({ "ph-1": 300 }, "readingTime");
    ConfigService.setAllMapConfig({ "2026-12-01": ["ph-1-300"] }, "readingStats");
    leave();

    for (let i = 0; i < 3; i++) {
      await sync(pc);
      await sync(phone);
    }
    expect(read(pc, () => ConfigService.getAllObjectConfig("readingTime"))).toEqual({ "pc-1": 900 });
    expect(read(phone, () => ConfigService.getAllObjectConfig("readingTime"))).toEqual({ "ph-1": 900 });
    expect(read(phone, () => ConfigService.getAllMapConfig("readingStats"))).toEqual({ "2026-12-01": ["ph-1-900"] });

    // More reading on the phone.
    use(phone);
    ConfigService.setAllObjectConfig({ "ph-1": 960 }, "readingTime");
    leave();
    await sync(phone);
    await sync(pc);
    expect(read(pc, () => ConfigService.getAllObjectConfig("readingTime"))).toEqual({ "pc-1": 960 });

    // Turning sync off and on again on the PC doesn't count the phone twice.
    use(pc);
    await resetSyncState();
    leave();
    await sync(pc);
    await sync(phone);
    await sync(pc);
    expect(read(pc, () => ConfigService.getAllObjectConfig("readingTime"))).toEqual({ "pc-1": 960 });
    expect(read(phone, () => ConfigService.getAllObjectConfig("readingTime"))).toEqual({ "ph-1": 960 });
  });

  it("starts over when another device wrote in between", async () => {
    await sync(pc);
    const real = files.get("/remote/ebuck-reader/sync.json")!;
    // Someone else writes right after our read.
    const data = JSON.parse(real.body);
    data.records["fav:md5:aaa"] = { v: true, t: clock + 5000 };
    let injected = false;
    const spy = vi.spyOn(Response.prototype, "text").mockImplementation(async function (this: Response) {
      if (!injected) {
        injected = true;
        files.set("/remote/ebuck-reader/sync.json", { body: JSON.stringify(data), etag: '"other"' });
        return real.body;
      }
      return files.get("/remote/ebuck-reader/sync.json")!.body;
    });
    use(phone);
    ConfigService.setObjectConfig("ph-1", { percentage: 0.5 }, "recordLocation");
    leave();
    await sync(phone);
    spy.mockRestore();
    const final = JSON.parse(files.get("/remote/ebuck-reader/sync.json")!.body);
    expect(final.records["fav:md5:aaa"].v).toBe(true);
    expect(final.records["progress:md5:aaa"].v).toEqual({ percentage: 0.5 });
  });
});
