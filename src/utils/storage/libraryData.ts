/** Work on the library and its settings as a whole. */
import localforage from "localforage";
import { CollectionUtil, ConfigService } from "../core";
import type { SyncRecord } from "../core/configService";
import DatabaseService from "./databaseService";
import { TABLES } from "./tableFile";

const LISTS = [
  "themeColors",
  "recentBooks",
  "deletedBooks",
  "favoriteBooks",
  "noteTags",
];
const OBJECTS = [
  "readingTime",
  "recordLocation",
  "pdfCrop",
  "bookCollection",
];

/**
 * Throws away all marks for sync and marks what is there now, so that the
 * next sync sends everything.
 */
export const generateSyncRecord = async (): Promise<void> => {
  const time = Date.now();
  const marks: Record<string, SyncRecord> = {};
  const mark = (
    type: string,
    catergory: string,
    name: string,
    key: string,
    operation: SyncRecord["operation"]
  ) => {
    const id = ConfigService.syncRecordId({ type, catergory, name, key });
    marks[id] = { operation, time };
  };

  for (const table of TABLES)
    for (const { key } of await DatabaseService.readAllRecords(table))
      mark("database", "sqlite", table, key, "save");
  for (const name of LISTS)
    if (ConfigService.getAllListConfig(name).length)
      mark("config", "listConfig", "general", name, "update");
  for (const name of OBJECTS)
    for (const key of Object.keys(ConfigService.getAllObjectConfig(name)))
      mark("config", "objectConfig", name, key, "update");
  for (const shelf of Object.keys(ConfigService.getAllMapConfig("shelfList")))
    if (shelf !== "New")
      mark("config", "mapConfig", "shelfList", shelf, "update");
  ConfigService.setAllSyncRecord(marks);
};

/** Empties the app's own storage. Files in a library folder stay. */
export const clearAllData = async (): Promise<void> => {
  const fingerPrint = ConfigService.getItem("fingerPrint");
  await localforage.clear();
  sessionStorage.clear();
  localStorage.clear();
  if (fingerPrint) ConfigService.setItem("fingerPrint", fingerPrint);
};

export const getStorageLocation = (): string | null =>
  ConfigService.getItem("storageLocation");

export const reloadManager = (): void => window.location.reload();

/**
 * Moves the books of a collection, and of those inside it, to the trash. The
 * collections are gone afterwards.
 */
export const removeCollectionToTrash = (key: string): void => {
  const collections = new CollectionUtil(ConfigService);
  const seen = new Set<string>();
  const remove = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const collection = collections.getCollection(id);
    if (collection) {
      [...collection.books].forEach(remove);
      collections.dissolveCollection(id);
      return;
    }
    ConfigService.setListConfig(id, "deletedBooks");
    ConfigService.deleteListConfig(id, "favoriteBooks");
  };
  if (collections.isCollection(key)) remove(key);
};
