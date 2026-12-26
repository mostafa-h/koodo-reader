/** Puts a backup (see backup.ts) into the library. */
import JSZip from "jszip";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { CATALOG_CHANGE_EVENT } from "../catalog/catalogStore";
import { saveKeptCover } from "../catalog/keptCovers";
import { generateSyncRecord } from "../storage/libraryData";
import { ConfigService } from "../core";
import DatabaseService, { isFolderMode } from "../storage/databaseService";
import { readTableFile, TABLES, type TableName } from "../storage/tableFile";
import BackgroundUtil from "./backgroundUtil";
import BookUtil from "./bookUtil";
import { BACKUP_SKIP_CONFIG_KEYS } from "./configUtil";
import CoverUtil from "./coverUtil";
import { imageType, makeDataUrl } from "./dataUrl";
import FontUtil from "./fontUtil";
import { pickFiles } from "./pickFiles";

const PICTURES = /^(jpe?g|png|webp|gif|bmp|svg)$/;

const showProgress = (part: number) =>
  toast.loading(`${i18n.t("Restoring...")} (${Math.round(part * 100)}%)`, {
    id: "backup",
  });

type Settings = Record<string, unknown>;

const readSettings = async (zip: JSZip): Promise<Settings> => {
  const text = await zip.file("config/config.json")?.async("string");
  const settings = text && JSON.parse(text);
  if (!settings || typeof settings !== "object")
    throw new Error("Not a backup of this app");
  return settings;
};

const readTables = async (zip: JSZip) => {
  const tables = new Map<TableName, any[]>();
  for (const table of TABLES) {
    const file = zip.file(`config/${table}.db`);
    if (file)
      tables.set(
        table,
        await readTableFile(await file.async("arraybuffer"), table)
      );
  }
  return tables;
};

const saveSettings = (settings: Settings) => {
  for (const [name, value] of Object.entries(settings))
    if (typeof value === "string" && !BACKUP_SKIP_CONFIG_KEYS.includes(name))
      ConfigService.setItem(name, value);
};

/** The backup's version wins; what only the library has stays. */
const mergeTable = async (table: TableName, incoming: any[]) => {
  if (!incoming.length) return;
  await DatabaseService.rewriteRecords(
    table,
    (records) => {
      const merged = new Map(records.map((row) => [row.key, row]));
      for (const row of incoming) {
        // A backup has its covers as files. They follow, if they can be read.
        const cover = table === "books" && merged.get(row.key)?.cover;
        merged.set(
          row.key,
          cover ? { ...row, cover: row.cover || cover } : row
        );
      }
      return [...merged.values()];
    },
    false
  );
};

/** Puts one file where the library keeps it. */
const restoreFile = async (
  kind: string,
  name: string,
  data: ArrayBuffer,
  covers: Map<string, string>
) => {
  const dot = name.lastIndexOf(".");
  const key = name.slice(0, dot);
  const ending = name.slice(dot + 1).toLowerCase();
  if (dot < 1) return;
  if (kind === "book") {
    // Left over from Koodo's reader.
    if (!key.startsWith("cache-")) await BookUtil.addBook(key, ending, data);
  } else if (kind === "font") {
    await FontUtil.saveFont(key, data, ending);
  } else if (PICTURES.test(ending)) {
    const url = makeDataUrl(imageType(name), data);
    if (kind === "background") await BackgroundUtil.saveImage(key, url);
    else if (kind === "catalog") await saveKeptCover(key, url);
    else if (isFolderMode()) await CoverUtil.addCover({ key, cover: url });
    else covers.set(name, url);
  }
};

/** Whether every file could be restored. */
const restoreFiles = async (zip: JSZip): Promise<boolean> => {
  const files = Object.values(zip.files).flatMap((file) => {
    const [, kind, name] =
      /^(book|cover|background|font|catalog)\/([^/\\]+)$/.exec(file.name) || [];
    return name && !file.dir ? [{ file, kind, name }] : [];
  });
  const covers = new Map<string, string>();
  let isComplete = true;
  for (const [at, { file, kind, name }] of files.entries()) {
    try {
      await restoreFile(kind, name, await file.async("arraybuffer"), covers);
    } catch (error) {
      console.error("A file could not be restored", error);
      isComplete = false;
    }
    showProgress((at + 1) / files.length);
  }
  await CoverUtil.saveCovers(covers);
  return isComplete;
};

export const restore = async (): Promise<"success" | "failed" | "cancel"> => {
  const [picked] = await pickFiles(".zip");
  if (!picked) return "cancel";
  try {
    showProgress(0);
    const zip = await JSZip.loadAsync(picked);
    // Everything is read before anything is changed.
    const settings = await readSettings(zip);
    const tables = await readTables(zip);
    for (const table of tables.keys())
      await DatabaseService.readAllRecords(table);
    for (const [table, rows] of tables) await mergeTable(table, rows);
    saveSettings(settings);
    const isComplete = await restoreFiles(zip);
    await generateSyncRecord();
    window.dispatchEvent(new Event(CATALOG_CHANGE_EVENT));
    return isComplete ? "success" : "failed";
  } catch (error) {
    console.error("The restore failed", error);
    return "failed";
  }
};
