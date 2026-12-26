/** The library folder: a folder the user picked, with the library as files. */
import localforage from "localforage";
import { ConfigService } from "../core";
import {
  forgetNativeFolder,
  getNativeFolder,
  hasNativeFolder,
  pickNativeFolder,
} from "../mobile/nativeFolder";
import { makeTableFile, TABLES } from "../storage/tableFile";
import { readDataUrl, typeEnding } from "./dataUrl";

type Folder = FileSystemDirectoryHandle;

/** There is no library folder, or the app may not use it right now. */
export class NoFolderError extends Error {
  constructor() {
    super("The library folder can't be opened");
    this.name = "NoFolderError";
  }
}

const isMissing = (error: any) => error?.name === "NotFoundError";

// ---- where the picked folder is remembered ----

const DATABASE = "KoodoFileSystemDB";
const STORE = "handles";
const HANDLE = "koodo_directory_handle";

const withHandles = async <T>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = use(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
};

/** The browser's own folders. */
const browserFolders = {
  pick: async (): Promise<Folder | null> => {
    const folder: Folder = await (window as any).showDirectoryPicker({
      mode: "readwrite",
      startIn: "documents",
    });
    await withHandles("readwrite", (store) => store.put(folder, HANDLE));
    return folder;
  },
  load: async (): Promise<Folder | null> =>
    (await withHandles("readonly", (store) => store.get(HANDLE))) || null,
  forget: async () => {
    await withHandles("readwrite", (store) => store.delete(HANDLE));
  },
};

/** Those of the Android app, which remembers the folder itself. */
const nativeFolders: typeof browserFolders = {
  pick: pickNativeFolder,
  load: getNativeFolder,
  forget: async () => {
    await forgetNativeFolder();
  },
};

const folders = () => (hasNativeFolder() ? nativeFolders : browserFolders);

// ---- access ----

type Access = "granted" | "prompt" | "none";

let current: Folder | null = null;

const forget = async () => {
  current = null;
  await folders().forget();
};

const permission = (folder: Folder, how: "query" | "request") => {
  const handle = folder as any;
  return (
    how === "query"
      ? handle.queryPermission({ mode: "readwrite" })
      : handle.requestPermission({ mode: "readwrite" })
  ) as Promise<PermissionState>;
};

/**
 * What the app may do with the remembered folder. Forgets a folder that is
 * gone or was refused.
 */
const checkAccess = async (
  how: "query" | "request" = "query"
): Promise<{ access: Access; folder: Folder | null }> => {
  let folder = current;
  try {
    folder ??= await folders().load();
    if (!folder) return { access: "none", folder: null };
    // Another one may have been picked in the meantime.
    folder = current ??= folder;
    const state = await permission(folder, how);
    if (state === "prompt") return { access: "prompt", folder };
    if (state === "granted") {
      // The permission outlives a folder that was moved or deleted.
      for await (const _ of (folder as any).entries()) break;
      return { access: "granted", folder };
    }
    if (folder === current) await forget();
  } catch (error) {
    if (folder && folder === current && isMissing(error))
      await forget().catch(() => {});
    else console.error("Could not look into the library folder", error);
  }
  return { access: "none", folder: null };
};

let checking: ReturnType<typeof checkAccess> | null = null;

/** The library folder. Many files asked for at once share one check. */
const getFolder = async (): Promise<Folder> => {
  checking ??= checkAccess().finally(() => (checking = null));
  const { access, folder } = await checking;
  if (access !== "granted" || !folder) throw new NoFolderError();
  return folder;
};

// ---- files ----

const partsOf = (path = "") => path.split("/").filter(Boolean);

const openFolder = async (path?: string, create = false): Promise<Folder> => {
  let folder = await getFolder();
  for (const name of partsOf(path))
    folder = await folder.getDirectoryHandle(name, { create });
  return folder;
};

const READ_ATTEMPTS = 4;

/** null when the file isn't there; every other problem is thrown. */
const read = async (
  name: string,
  path?: string
): Promise<ArrayBuffer | null> => {
  for (let attempt = 1; ; attempt++) {
    try {
      const file = await (await openFolder(path)).getFileHandle(name);
      return await (await file.getFile()).arrayBuffer();
    } catch (error: any) {
      if (isMissing(error)) return null;
      // Also what browsers say when the file was replaced since getFile().
      if (error?.name !== "NotReadableError" || attempt === READ_ATTEMPTS)
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 30 * attempt));
    }
  }
};

/** Throws when it didn't work. The old content stays until all is written. */
const write = async (
  name: string,
  content: string | ArrayBuffer,
  path?: string
) => {
  const folder = await openFolder(path, true);
  const isNew = await folder.getFileHandle(name).then(
    () => false,
    (error) => isMissing(error)
  );
  const file = await folder.getFileHandle(name, { create: true });
  let stream: any;
  try {
    stream = await file.createWritable();
    await stream.write(content);
    await stream.close();
  } catch (error) {
    await stream?.abort?.().catch(() => {});
    // Asking for the file has made an empty one.
    if (isNew) await folder.removeEntry(name).catch(() => {});
    throw error;
  }
};

/** Whether there was a file to remove. */
const remove = async (name: string, path?: string): Promise<boolean> => {
  try {
    const folder = await openFolder(path);
    await folder.getFileHandle(name);
    await folder.removeEntry(name);
    return true;
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
};

export class LocalFileManager {
  static isSupported(): boolean {
    return hasNativeFolder() || "showDirectoryPicker" in window;
  }

  /** Lets the user pick a folder; null when there is none in the end. */
  static async requestDirectoryAccess(): Promise<Folder | null> {
    if (!this.isSupported()) return null;
    try {
      const folder = await folders().pick();
      if (!folder) return null;
      current = folder;
      return (await checkAccess("request")).access === "granted"
        ? folder
        : null;
    } catch (error: any) {
      if (error?.name !== "AbortError")
        console.error("Could not open the folder", error);
      return null;
    }
  }

  static async getPermissionStatus(): Promise<{
    hasAccess: boolean;
    needsReauthorization: boolean;
    directoryName?: string;
  }> {
    const { access, folder } = await checkAccess();
    return {
      hasAccess: access === "granted",
      needsReauthorization: access === "prompt",
      ...(folder ? { directoryName: folder.name } : {}),
    };
  }

  /** Call it from a click: browsers only ask after one. */
  static async ensureDirectoryAccess(): Promise<Folder | null> {
    const { access, folder } = await checkAccess("request");
    if (access === "granted") return folder;
    return access === "prompt" ? null : this.requestDirectoryAccess();
  }

  static async clearStoredAccess(): Promise<void> {
    await forget();
  }

  static async saveFile(
    name: string,
    content: string | ArrayBuffer,
    folder?: string
  ): Promise<boolean> {
    try {
      await write(name, content, folder);
      return true;
    } catch (error) {
      console.error("Could not write to the library folder", error);
      return false;
    }
  }

  static async readFile(
    name: string,
    folder?: string
  ): Promise<ArrayBuffer | null> {
    try {
      return await read(name, folder);
    } catch (error) {
      console.error("Could not read from the library folder", error);
      return null;
    }
  }

  /** A table's file: null when it isn't there, fails on other problems. */
  static readDatabase(name: string): Promise<ArrayBuffer | null> {
    return read(name, "config");
  }

  /** Fails when the file could not be written. */
  static writeDatabase(name: string, content: ArrayBuffer): Promise<void> {
    return write(name, content, "config");
  }

  /** Fails when the file is there and can't be removed. */
  static async removeDatabase(name: string): Promise<void> {
    await remove(name, "config");
  }

  static async fileExists(name: string, folder?: string): Promise<boolean> {
    try {
      await (await openFolder(folder)).getFileHandle(name);
      return true;
    } catch {
      return false;
    }
  }

  static async deleteFile(name: string, folder?: string): Promise<boolean> {
    try {
      return await remove(name, folder);
    } catch (error) {
      console.error("Could not delete from the library folder", error);
      return false;
    }
  }

  static async listFiles(folder?: string): Promise<string[]> {
    try {
      const names: string[] = [];
      const entries = (await openFolder(folder)) as any;
      for await (const [name, handle] of entries.entries())
        if (handle.kind === "file") names.push(name);
      return names;
    } catch (error) {
      if (!isMissing(error) && !(error instanceof NoFolderError))
        console.error("Could not list the library folder", error);
      return [];
    }
  }
}

const listing = new Map<string, Promise<string[]>>();

/**
 * The files `<name>.<ending>` of a folder, whatever their ending. A page of
 * books asks for its covers at the same moment; they share one listing.
 */
export const filesNamed = async (
  name: string,
  folder: string
): Promise<string[]> => {
  let list = listing.get(folder);
  if (!list) {
    list = LocalFileManager.listFiles(folder).finally(() =>
      listing.delete(folder)
    );
    listing.set(folder, list);
  }
  return (await list).filter(
    (file) => file.slice(0, file.lastIndexOf(".")) === name
  );
};

/** Writes `<name>.<ending>`, in place of one with another ending. */
export const saveNamedFile = async (
  name: string,
  ending: string,
  content: ArrayBuffer,
  folder: string
) => {
  await write(`${name}.${ending}`, content, folder);
  for (const file of await filesNamed(name, folder))
    if (file !== `${name}.${ending}`)
      await LocalFileManager.deleteFile(file, folder);
};

export const deleteNamedFiles = async (name: string, folder: string) => {
  for (const file of await filesNamed(name, folder))
    await LocalFileManager.deleteFile(file, folder);
};

// ---- moving in ----

/**
 * Copies the library from the app into the folder. Fails when anything could
 * not be written. The books go last: a folder with books.db counts as a
 * finished library.
 */
export const exportToLocalFile = async (): Promise<void> => {
  const books: any[] = (await localforage.getItem<any[]>("books")) || [];
  const rows: any[] = [];
  for (const book of books) {
    const cover = readDataUrl(book.cover);
    if (cover)
      await write(`${book.key}.${typeEnding(cover.type)}`, cover.data, "cover");
    // Anything that can't become a file stays in the database.
    rows.push(cover ? { ...book, cover: "" } : book);

    const data = await localforage.getItem<ArrayBuffer>(book.key);
    if (data)
      await write(`${book.key}.${book.format.toLowerCase()}`, data, "book");
  }

  const backgrounds = ConfigService.getAllObjectConfig("customBackgrounds");
  const fonts = ConfigService.getAllObjectConfig("customFonts");
  for (const name of await localforage.keys()) {
    const [, kind, id] = /^(background|font|catalog)_(.+)$/.exec(name) || [];
    if (!kind) continue;
    const media = readDataUrl((await localforage.getItem<string>(name)) || "");
    if (!media) continue;
    const ending =
      kind === "font"
        ? fonts[id]?.type || typeEnding(media.type)
        : (kind === "background" && backgrounds[id]?.extension) ||
          typeEnding(media.type).replace("jpeg", "jpg");
    await write(`${id}.${ending}`, media.data, kind);
  }

  for (const table of TABLES.filter((name) => name !== "books")) {
    const records = (await localforage.getItem<any[]>(table)) || [];
    if (records.length)
      await LocalFileManager.writeDatabase(
        `${table}.db`,
        await makeTableFile(records, table)
      );
  }
  if (rows.length)
    await LocalFileManager.writeDatabase(
      "books.db",
      await makeTableFile(rows, "books")
    );
};
