import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Only needed for copying the library, and they need a browser.
vi.mock("../file/bookUtil", () => ({ default: {} }));
vi.mock("../file/coverUtil", () => ({ default: {} }));
vi.mock("../storage/databaseService", () => ({ default: {} }));

/** Stands in for LocalFolder.kt: the same calls, with files in a Map. */
const files = new Map<string, string>();
let failReads = false;
let pickedName = "";
let isCancelled = false;
let failSave = false;

const install = () => {
  const page: any = {};
  vi.stubGlobal("window", page);
  const open = new Map<number, string>();
  let token = 1;
  const isDir = (path: string) =>
    path === "" || [...files.keys()].some((key) => key.startsWith(path + "/"));
  const fail = (name: string) => {
    throw Object.assign(new Error(name), { name });
  };
  const methods: Record<string, (...args: any[]) => any> = {
    name: () => "Books",
    pick: () => null,
    kind: (path) => (files.has(path) ? "file" : isDir(path) ? "dir" : ""),
    makeDir: () => null,
    list: (path) => {
      const prefix = path ? path + "/" : "";
      const names = [...files.keys()]
        .filter((key) => key.startsWith(prefix))
        .map((key) => key.slice(prefix.length).split("/"));
      return [...new Set(names.map((parts) => parts[0]))].map((name) => ({
        name,
        isDir: !files.has(prefix + name),
      }));
    },
    openRead: (path) => {
      if (failReads) fail("OperationError");
      if (!files.has(path)) fail("NotFoundError");
      open.set(token, files.get(path)!);
      return token++;
    },
    readPart: (id) => {
      const rest = open.get(id)!;
      open.set(id, rest.slice(1024 * 1024));
      return rest.slice(0, 1024 * 1024);
    },
    openWrite: () => {
      open.set(token, "");
      return token++;
    },
    writePart: (id, part) => void open.set(id, open.get(id) + part),
    finishWrite: (id, path) => void files.set(path, open.get(id)!),
    delete: (path) => void files.delete(path),
    pickTarget: (name) => {
      if (isCancelled) return null;
      pickedName = name;
      files.set("saved", "");
      return 99;
    },
    finishTarget: (id) => {
      if (failSave) fail("OperationError");
      files.set("saved", open.get(id)!);
    },
    dropTarget: () => void files.delete("saved"),
  };
  page.EbuckFolder = {
    connect: () => setTimeout(() => page.__EBUCK_FOLDER_KEY__("secret")),
    call: (key: string, id: number, method: string, args: string) => {
      if (key !== "secret") return;
      let reply: any;
      try {
        reply = { value: methods[method](...JSON.parse(args)) ?? null };
      } catch (error: any) {
        reply = { error: error.name, message: error.message };
      }
      setTimeout(() => page.__EBUCK_FOLDER_REPLY__(id, reply));
    },
  };
};

describe("library folder in the Android app", () => {
  beforeEach(() => {
    files.clear();
    failReads = isCancelled = failSave = false;
    vi.resetModules();
    install();
  });
  afterEach(() => vi.unstubAllGlobals());

  const load = async () =>
    (await import("../file/localFile")).LocalFileManager;

  it("writes, lists, reads and deletes files of any size", async () => {
    const manager = await load();
    const big = new Uint8Array(2_000_003).map((_, i) => i * 7);
    expect(await manager.saveFile("1.epub", big.buffer, "book")).toBe(true);
    expect(await manager.saveFile("2.epub", new ArrayBuffer(0), "book")).toBe(true);
    expect((await manager.listFiles("book")).sort()).toEqual(["1.epub", "2.epub"]);
    const read = await manager.readFile("1.epub", "book");
    expect(Buffer.from(read!).equals(Buffer.from(big))).toBe(true);
    expect((await manager.readFile("2.epub", "book"))!.byteLength).toBe(0);
    expect(await manager.deleteFile("1.epub", "book")).toBe(true);
    expect(await manager.fileExists("1.epub", "book")).toBe(false);
  });

  it("remembers the folder and takes going back as no choice", async () => {
    const manager = await load();
    expect(manager.isSupported()).toBe(true);
    expect((await manager.getPermissionStatus()).directoryName).toBe("Books");
    expect(await manager.requestDirectoryAccess()).toBeNull();
  });

  it("tells a missing database from an unreadable one", async () => {
    const manager = await load();
    expect(await manager.readDatabase("books.db")).toBeNull();
    await manager.saveFile("books.db", "x", "config");
    expect((await manager.readDatabase("books.db"))!.byteLength).toBe(1);
    failReads = true;
    await expect(manager.readDatabase("books.db")).rejects.toThrow();
  });

  it("saves a backup where the user chose, or says that nothing was saved", async () => {
    const { saveFile } = await import("../file/saveFile");
    const content = new Blob(["a".repeat(1_000_000)]);
    expect(await saveFile(content, "War: and/or Peace.zip")).toBe("success");
    expect(pickedName).toBe("War_ and_or Peace.zip");
    expect(atob(files.get("saved")!)).toBe("a".repeat(1_000_000));
    isCancelled = true;
    expect(await saveFile(content, "b.zip")).toBe("cancel");
    isCancelled = false;
    failSave = true;
    await expect(saveFile(content, "b.zip")).rejects.toThrow();
    await vi.waitFor(() => expect(files.has("saved")).toBe(false));
  });
});
