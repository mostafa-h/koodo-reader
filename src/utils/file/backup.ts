import BookUtil from "./bookUtil";
import CoverUtil from "./coverUtil";
import { ConfigService } from "../core";
import DatabaseService from "../storage/databaseService";
import { saveFile } from "./saveFile";
import JSZip from "jszip";
import ConfigUtil from "./configUtil";
import BackgroundUtil from "./backgroundUtil";
import FontUtil from "./fontUtil";
import toast from "react-hot-toast";

declare var window: any;

export type BackupResult = "success" | "failed" | "cancel";

/** Saves the whole library to a file the user picks. */
export const backup = async (_service = "local"): Promise<BackupResult> => {
  const now = new Date();
  const fileName = `ebuck-readeer-backup-${now.getFullYear()}-${
    now.getMonth() + 1
  }-${now.getDate()}-${Date.now()}.zip`;
  try {
    const blob = await backupFromStorage();
    return blob ? await saveFile(blob, fileName) : "failed";
  } catch (error) {
    console.error("Backup failed", error);
    return "failed";
  }
};
export const backupFromStorage = async () => {
  let zip = new JSZip();
  let books = await DatabaseService.getDbBuffer("books");
  let notes = await DatabaseService.getDbBuffer("notes");
  let bookmarks = await DatabaseService.getDbBuffer("bookmarks");
  let words = await DatabaseService.getDbBuffer("words");
  let plugins = await DatabaseService.getDbBuffer("plugins");
  let config = JSON.stringify(await ConfigUtil.dumpConfig("config"));
  let sync = JSON.stringify(await ConfigUtil.dumpConfig("sync"));
  await zipCover(zip);
  await zipBook(zip);
  await zipBackground(zip);
  await zipFont(zip);
  let result = await zipConfig(
    zip,
    books,
    notes,
    bookmarks,
    words,
    plugins,
    config,
    sync
  );
  if (!result) return false;
  return await zip.generateAsync({ type: "blob" });
};
export const zipBook = (zip: any) => {
  return new Promise<boolean>(async (resolve) => {
    let books = await DatabaseService.getAllRecords("books");
    let bookZip = zip.folder("book");
    let data: any = [];
    books &&
      books.forEach((item) => {
        data.push(
          BookUtil.fetchBook(
            item.key,
            item.format.toLowerCase(),
            false,
            item.path
          )
        );
      });
    try {
      let results = await Promise.all(data);
      for (let i = 0; i < books.length; i++) {
        results[i] &&
          bookZip.file(
            `${books[i].key}.${books[i].format.toLocaleLowerCase()}`,
            results[i]
          );
      }
      resolve(true);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(errorMessage);
      resolve(false);
    }
  });
};
export const zipCover = async (zip: any) => {
  let books = await DatabaseService.getAllRecords("books");
  let coverZip = zip.folder("cover");
  for (let i = 0; i < books.length; i++) {
    let cover = await CoverUtil.getCover(books[i]);
    if (!cover) {
      continue;
    }
    const result = await CoverUtil.convertCoverBase64(cover);
    coverZip.file(`${books[i].key}.${result.extension}`, result.arrayBuffer);
  }
};

export const zipBackground = async (zip: any) => {
  const backgroundIds = ConfigService.getAllListConfig("backgroundList") || [];
  const bgZip = zip.folder("background");
  for (const id of backgroundIds) {
    const meta = BackgroundUtil.getImageMeta(id);
    if (!meta) continue;
    try {
      const dataUrl = await BackgroundUtil.loadImage(id, meta.extension);
      if (!dataUrl) continue;
      const { arrayBuffer, extension } = BackgroundUtil.convertDataUrl(dataUrl);
      bgZip.file(`${id}.${extension}`, arrayBuffer);
    } catch (error) {
      console.error(`Failed to backup background ${id}:`, error);
    }
  }
};

export const zipFont = async (zip: any) => {
  const fontIds = ConfigService.getAllListConfig("fontList") || [];
  const fontZip = zip.folder("font");
  for (const id of fontIds) {
    const meta = FontUtil.getFontMeta(id);
    if (!meta) continue;
    try {
      const buffer = await FontUtil.loadFontArrayBuffer(id, meta.type);
      if (!buffer) continue;
      fontZip.file(`${id}.${meta.type}`, buffer);
    } catch (error) {
      console.error(`Failed to backup font ${id}:`, error);
    }
  }
};

export const zipConfig = (
  zip: any,
  bookBuffer: ArrayBuffer,
  noteBuffer: ArrayBuffer,
  bookmarkBuffer: ArrayBuffer,
  wordBuffer: ArrayBuffer,
  pluginBuffer: ArrayBuffer,
  config: string,
  sync: string
) => {
  return new Promise<boolean>((resolve) => {
    try {
      let configZip = zip.folder("config");
      configZip
        .file("notes.db", noteBuffer)
        .file("books.db", bookBuffer)
        .file("bookmarks.db", bookmarkBuffer)
        .file("words.db", wordBuffer)
        .file("plugins.db", pluginBuffer)
        .file("config.json", config)
        .file("sync.json", sync);
      resolve(true);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(errorMessage);
      resolve(false);
    }
  });
};
