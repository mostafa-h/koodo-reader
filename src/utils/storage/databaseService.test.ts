import { createRequire } from "node:module";
import { join } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { exportToLocalFile, LocalFileManager } from "../file/localFile";
import Database from "./databaseService";

/** A folder in memory, with the shape of the browser's folder handles. */
class FakeFolder {
  kind = "directory";
  items = new Map<string, any>();
  isGone = false;
  constructor(
    public name: string,
    private log: string[] = []
  ) {}
  private missing(name: string): never {
    throw new DOMException(name, "NotFoundError");
  }
  async *entries() {
    if (this.isGone) this.missing(this.name);
    yield* this.items.entries();
  }
  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    if (!this.items.has(name)) {
      if (!options?.create) this.missing(name);
      this.items.set(name, new FakeFolder(name, this.log));
    }
    return this.items.get(name);
  }
  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!this.items.has(name)) {
      if (!options?.create) this.missing(name);
      this.items.set(name, {
        kind: "file",
        data: new Uint8Array(),
        getFile: async function () {
          if (disk.cannotRead && disk.cannotRead--) throw new DOMException("", "NotReadableError");
          return new Blob([this.data]);
        },
        createWritable: async function () {
          const parts: any[] = [];
          return {
            write: async (part: any) => void parts.push(part),
            close: async () => {
              if (disk.isFull || disk.refuses === name)
                throw new DOMException("", "QuotaExceededError");
              this.data = new Uint8Array(await new Blob(parts).arrayBuffer());
              disk.written.push(name);
            },
          };
        },
      });
    }
    return this.items.get(name);
  }
  async removeEntry(name: string) {
    if (!this.items.delete(name)) this.missing(name);
  }
  async queryPermission() {
    return disk.permission;
  }
  async requestPermission() {
    return disk.permission;
  }
}

const disk = {
  permission: "granted",
  isFull: false,
  /** How many times reading a file fails. */
  cannotRead: 0,
  refuses: "",
  written: [] as string[],
};
let folder: FakeFolder | null = null;
const inApp = new Map<string, any>();

vi.mock("../mobile/nativeFolder", () => ({
  hasNativeFolder: () => true,
  getNativeFolder: async () => folder,
  pickNativeFolder: async () => folder,
  forgetNativeFolder: async () => void (folder = null),
}));
vi.mock("localforage", () => ({
  default: {
    getItem: async (key: string) => structuredClone(inApp.get(key) ?? null),
    setItem: async (key: string, value: any) =>
      void inApp.set(key, structuredClone(value)),
    removeItem: async (key: string) => void inApp.delete(key),
    keys: async () => [...inApp.keys()],
  },
}));

const settings = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => settings.get(key) ?? null,
  setItem: (key: string, value: string) => void settings.set(key, value),
  removeItem: (key: string) => void settings.delete(key),
});
const sqlJs = join(process.cwd(), "public/lib/sqljs-wasm");
let SQL: any;
beforeAll(async () => {
  const initSqlJs = createRequire(import.meta.url)(join(sqlJs, "sql-wasm.js"));
  SQL = await initSqlJs({ locateFile: (file: string) => join(sqlJs, file) });
  vi.stubGlobal("window", { initSqlJs: async () => SQL });
});

const mark = (key: string, value = "x") => ({
  key,
  bookKey: "b1",
  cfi: "{}",
  label: value,
  percentage: "0",
  chapter: "",
});
const marks = () =>
  Object.entries(JSON.parse(settings.get("syncRecord") || "{}")).map(
    ([id, value]: any) => `${value.operation} ${id.split(".").pop()}`
  );
const putFile = async (name: string, data: Uint8Array | ArrayBuffer) => {
  const config = await folder!.getDirectoryHandle("config", { create: true });
  (await config.getFileHandle(name, { create: true })).data = new Uint8Array(
    data
  );
};
const getFile = (name: string): Uint8Array | undefined =>
  folder!.items.get("config")?.items.get(name)?.data;

beforeEach(async () => {
  settings.clear();
  inApp.clear();
  Object.assign(disk, {
    permission: "granted",
    isFull: false,
    cannotRead: 0,
    refuses: "",
    written: [],
  });
  await LocalFileManager.clearStoredAccess();
  folder = new FakeFolder("library");
});

describe.each(["app", "folder"])("tables in the %s", (mode) => {
  beforeEach(() => {
    settings.set("isUseLocal", mode === "folder" ? "yes" : "no");
  });

  it("keeps every change of many made at once", async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        Database.saveRecord(mark(`m${i}`), "bookmarks")
      )
    );
    await Promise.all([
      Database.deleteRecord("m3", "bookmarks"),
      Database.updateRecord(mark("m4", "new"), "bookmarks"),
      Database.saveRecord(mark("m20"), "bookmarks"),
    ]);
    const all = await Database.getAllRecords("bookmarks");
    expect(all).toHaveLength(20);
    expect(all.find((m) => m.key === "m3")).toBeUndefined();
    expect(all.find((m) => m.key === "m4").label).toBe("new");
  });

  it("carries on after a change that failed", async () => {
    const bad = Database.changeRecords("bookmarks", () => {
      throw new Error("no");
    });
    await Database.saveRecord(mark("a"), "bookmarks");
    await bad.catch(() => {});
    await expect(
      Database.changeRecords("bookmarks", () => {
        throw new Error("no");
      })
    ).rejects.toThrow();
    await Database.saveRecord(mark("b"), "bookmarks");
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual(["a", "b"]);
  });

  it("marks only what changed", async () => {
    await Database.saveAllRecords(
      [mark("a"), mark("b"), mark("c")],
      "bookmarks",
      false
    );
    expect(marks()).toEqual([]);
    await Database.changeRecords("bookmarks", (m) =>
      m.key === "b" ? { ...m, label: "y" } : null
    );
    await Database.deleteRecord("none", "bookmarks");
    expect(marks()).toEqual(["update b"]);
    await Database.saveAllRecords([mark("a")], "bookmarks");
    expect(marks().sort()).toEqual(["delete b", "delete c", "save a"]);
  });

  it("rewrites a table without losing what is saved meanwhile", async () => {
    await Database.saveRecord(mark("a"), "bookmarks");
    await Promise.all([
      Database.saveRecord(mark("b"), "bookmarks"),
      Database.rewriteRecords("bookmarks", (all) => [...all, mark("c")]),
      Database.saveRecord(mark("d"), "bookmarks"),
    ]);
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("gives a copy of a record", async () => {
    await Database.saveRecord(mark("a"), "bookmarks");
    const [one, two] = await Promise.all([
      Database.getRecord("a", "bookmarks"),
      Database.getRecord("a", "bookmarks"),
    ]);
    one.label = "changed";
    expect(two.label).toBe("x");
  });

  it("sees a change right after it was made", async () => {
    await Database.saveRecord(mark("a"), "bookmarks");
    const early = Database.getRecord("a", "bookmarks");
    await Database.updateRecord(mark("a", "later"), "bookmarks");
    expect((await Database.getRecord("a", "bookmarks")).label).toBe("later");
    await early;
  });
});

describe("table files", () => {
  beforeEach(() => void settings.set("isUseLocal", "yes"));

  const makeOldFile = (sql: string) => {
    const db = new SQL.Database();
    db.exec(sql);
    return db.export() as Uint8Array;
  };

  it("reads and extends files without the newest columns", async () => {
    await putFile(
      "words.db",
      makeOldFile(
        `CREATE TABLE words (key text PRIMARY KEY, bookKey text, date object, word text, chapter text);
         INSERT INTO words VALUES ('w1', 'b1', '{"year":2020,"month":1,"day":2}', 'old', '')`
      )
    );
    const before = getFile("words.db");
    const [old] = await Database.getAllRecords("words");
    expect(old).toMatchObject({ key: "w1", word: "old", sentence: "" });
    expect(getFile("words.db")).toBe(before);
    await Database.saveRecord(
      { ...old, key: "w2", sentence: "A sentence" },
      "words"
    );
    expect(
      (await Database.getAllRecords("words")).map((w) => [w.key, w.sentence])
    ).toEqual([
      ["w1", ""],
      ["w2", "A sentence"],
    ]);
  });

  it("leaves what it doesn't know in the file", async () => {
    await putFile(
      "bookmarks.db",
      makeOldFile(
        `CREATE TABLE bookmarks (key text PRIMARY KEY, bookKey text, cfi text, label text, percentage text, chapter text, newer text);
         INSERT INTO bookmarks VALUES ('a', 'b1', '{}', 'x', '0', '', 'from a newer version')`
      )
    );
    await Database.saveRecord(mark("b"), "bookmarks");
    expect(
      (await Database.getAllRecords("bookmarks")).map((m) => m.newer)
    ).toEqual(["from a newer version", null]);
  });

  it("keeps a cover that is only in the database", async () => {
    await putFile(
      "books.db",
      makeOldFile(
        `CREATE TABLE books (key text PRIMARY KEY, name text, author text, description text, md5 text, cover text, format text, publisher text, size integer, page integer, path text, charset text);
         INSERT INTO books VALUES ('1', 'n', '', '', '', 'data:image/png;base64,AAAA', 'TXT', '', 1, 0, '', '')`
      )
    );
    const [book] = await Database.getAllRecords("books");
    await Database.updateRecord({ ...book, name: "new", cover: "" }, "books");
    await Database.saveAllRecords(
      [{ ...book, name: "newer", cover: "" }],
      "books"
    );
    expect(await Database.getRecord("1", "books")).toMatchObject({
      name: "newer",
      cover: "data:image/png;base64,AAAA",
    });
  });

  it.each([
    ["isn't a database", new TextEncoder().encode("not a database, no")],
    ["has other tables", null],
  ])("refuses to change a file that %s", async (_, content) => {
    const data = content || makeOldFile("CREATE TABLE other (a)");
    await putFile("notes.db", data);
    for (const change of [
      Database.saveRecord({ key: "n" }, "notes"),
      Database.updateRecord({ key: "n" }, "notes"),
      Database.deleteRecord("n", "notes"),
      Database.deleteRecordsByBookKey("b", "notes"),
      Database.saveAllRecords([{ key: "n" }], "notes"),
      Database.deleteAllRecords("notes"),
      Database.getAllRecords("notes"),
      Database.getDbBuffer("notes"),
    ])
      await expect(change).rejects.toThrow();
    expect(getFile("notes.db")).toEqual(new Uint8Array(data));
    expect(marks()).toEqual([]);
  });

  it("refuses to change what can't be read right now", async () => {
    await Database.saveRecord(mark("a"), "bookmarks", false);
    disk.cannotRead = Infinity;
    await expect(
      Database.saveRecord(mark("b"), "bookmarks")
    ).rejects.toThrow();
    await expect(Database.deleteAllRecords("bookmarks")).rejects.toThrow();
    disk.cannotRead = 0;
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual(["a"]);
    expect(marks()).toEqual([]);
  });

  it("reads again when a file was replaced while it was being read", async () => {
    await Database.saveRecord(mark("a"), "bookmarks");
    disk.cannotRead = 2;
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual(["a"]);
  });

  it("reports a write that failed, and leaves no empty file", async () => {
    disk.isFull = true;
    await expect(
      Database.saveRecord(mark("a"), "bookmarks")
    ).rejects.toThrow();
    expect(getFile("bookmarks.db")).toBeUndefined();
    expect(marks()).toEqual([]);
    expect(await LocalFileManager.saveFile("a", "b")).toBe(false);
  });

  it("takes an empty file, left by a write cut short, as an empty table", async () => {
    await putFile("bookmarks.db", new Uint8Array());
    expect(await Database.getAllRecords("bookmarks")).toEqual([]);
    await Database.saveRecord(mark("a"), "bookmarks");
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual(["a"]);
  });

  it("doesn't mix up a folder without access and an empty library", async () => {
    await Database.saveRecord(mark("a"), "bookmarks", false);
    disk.permission = "prompt";
    expect(await Database.getAllRecords("bookmarks")).toEqual([]);
    await expect(Database.getDbBuffer("bookmarks")).rejects.toThrow();
    await expect(Database.readAllRecords("bookmarks")).rejects.toThrow();
    const change = vi.fn((all: any[]) => all);
    await expect(
      Database.rewriteRecords("bookmarks", change)
    ).rejects.toThrow();
    expect(change).not.toHaveBeenCalled();
    await expect(
      Database.saveRecord(mark("b"), "bookmarks")
    ).rejects.toThrow();
    expect(await LocalFileManager.getPermissionStatus()).toEqual({
      hasAccess: false,
      needsReauthorization: true,
      directoryName: "library",
    });
    disk.permission = "granted";
    expect(await Database.getAllRecordKeys("bookmarks")).toEqual(["a"]);
  });

  it("forgets a folder that is gone", async () => {
    folder!.isGone = true;
    expect(await LocalFileManager.getPermissionStatus()).toEqual({
      hasAccess: false,
      needsReauthorization: false,
    });
    expect(folder).toBeNull();
  });
});

describe("moving the library into a folder", () => {
  const book = {
    key: "1",
    name: "n",
    format: "TXT",
    cover: "data:image/svg+xml;base64,AAAA",
  };
  beforeEach(() => {
    settings.set(
      "customFonts",
      JSON.stringify({ f: { label: "F", value: "f", type: "otf" } })
    );
    inApp.set("books", [
      { ...book },
      { ...book, key: "2", cover: "https://example.org/cover.png" },
    ]);
    inApp.set("1", new Uint8Array([1]).buffer);
    inApp.set("bookmarks", [mark("a")]);
    inApp.set("font_f", "data:font/otf;base64,AAAA");
    inApp.set("background_b", "data:image/jpeg;base64,AAAA");
  });

  it("writes everything, the books last", async () => {
    await exportToLocalFile();
    expect(disk.written).toEqual([
      "1.svg",
      "1.txt",
      "f.otf",
      "b.jpg",
      "bookmarks.db",
      "books.db",
    ]);
    settings.set("isUseLocal", "yes");
    expect(
      (await Database.getAllRecords("books")).map((b) => b.cover)
    ).toEqual(["", "https://example.org/cover.png"]);
  });

  it("fails, without books.db, when a file could not be written", async () => {
    disk.refuses = "b.jpg";
    await expect(exportToLocalFile()).rejects.toThrow();
    expect(getFile("books.db")).toBeUndefined();
    expect(inApp.get("books")).toHaveLength(2);
  });
});
