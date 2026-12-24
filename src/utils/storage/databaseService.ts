/**
 * The library's tables: books, notes, bookmarks, looked-up words, plugins.
 * They are lists in the app's own storage or, with a library folder, SQLite
 * files in it.
 *
 * A change always reads the table first, and fails without touching anything
 * when that isn't possible: writing over a table that couldn't be read would
 * lose it.
 */
import localforage from "localforage";
import { ConfigService } from "../core";
import { LocalFileManager, NoFolderError } from "../file/localFile";
import { markRecords } from "./syncRecords";
import {
  makeTableFile,
  readTableFile,
  TableFile,
  type TableName,
} from "./tableFile";

/** Asked every time: it can change while the app runs. */
export const isFolderMode = () => ConfigService.getItem("isUseLocal") === "yes";

const fileOf = (table: string) => `${table}.db`;

const readStoredList = async (table: string): Promise<any[]> => {
  const list = await localforage.getItem<any[]>(table);
  if (list === null || list === undefined) return [];
  if (!Array.isArray(list)) throw new Error(`The table ${table} is damaged`);
  return list;
};

const readFromFolder = async (table: TableName): Promise<any[]> => {
  const data = await LocalFileManager.readDatabase(fileOf(table));
  return data ? readTableFile(data, table) : [];
};

/** Every record; fails when the table can't be read. */
const readTable = (table: TableName) =>
  isFolderMode() ? readFromFolder(table) : readStoredList(table);

/** For lists: nothing to show without a folder, but other problems count. */
const readForDisplay = (table: TableName) =>
  readTable(table).catch((error) => {
    if (error instanceof NoFolderError) return [];
    throw error;
  });

/**
 * Reads that are under way. A page of books asks for its records one by one
 * at the same moment; they share one reading of the file.
 */
const reading = new Map<string, Promise<any[]>>();

const readShared = (table: TableName) => {
  const id = `${isFolderMode()}-${table}`;
  let read = reading.get(id);
  if (!read) {
    read = readForDisplay(table).finally(() => {
      if (reading.get(id) === read) reading.delete(id);
    });
    reading.set(id, read);
  }
  return read;
};

const queues = new Map<string, Promise<unknown>>();

/**
 * Runs changes to one table one after another, also those of the reader in
 * another tab, so that none undoes another.
 */
const inTurn = <T>(table: string, change: () => Promise<T>): Promise<T> => {
  const run = () =>
    typeof navigator !== "undefined" && navigator.locks
      ? (navigator.locks.request(`library-${table}`, change) as Promise<T>)
      : change();
  const result = (queues.get(table) || Promise.resolve())
    .then(run)
    .finally(() => reading.clear());
  queues.set(
    table,
    result.catch(() => {})
  );
  return result;
};

const writeTable = async (table: TableName, records: any[]) => {
  if (!isFolderMode()) {
    if (records.length) await localforage.setItem(table, records);
    else await localforage.removeItem(table);
  } else if (records.length) {
    await LocalFileManager.writeDatabase(
      fileOf(table),
      await makeTableFile(records, table)
    );
  } else {
    await LocalFileManager.removeDatabase(fileOf(table));
  }
};

/**
 * In a library folder covers are files, so the database gets none. One that
 * is in there all the same may be the only copy and stays.
 */
const withFolderCovers = (books: any[], before: any[]) => {
  const covers = new Map(before.map((book) => [book.key, book.cover]));
  return books.map((b) => ({ ...b, cover: covers.get(b.key) || "" }));
};

/**
 * Changes a table file in place, so that everything else in it stays exactly
 * as it was. `edit` says whether there is something to save.
 */
const editFile = async (
  table: TableName,
  edit: (file: TableFile) => boolean
) => {
  const data = await LocalFileManager.readDatabase(fileOf(table));
  const file = data
    ? await TableFile.open(data, table)
    : await TableFile.create(table);
  try {
    if (!edit(file)) return;
    if (file.isEmpty) await LocalFileManager.removeDatabase(fileOf(table));
    else await LocalFileManager.writeDatabase(fileOf(table), file.toBuffer());
  } finally {
    file.close();
  }
};

/** Removes the records that match and gives their keys. */
const removeWhere = async (
  table: TableName,
  matches: (record: any) => boolean
): Promise<string[]> => {
  if (isFolderMode()) {
    let keys: string[] = [];
    await editFile(table, (file) => {
      keys = file
        .records()
        .filter(matches)
        .map((record) => record.key);
      file.remove(keys);
      return keys.length > 0;
    });
    return keys;
  }
  const records = await readStoredList(table);
  const keys = records.filter(matches).map((record) => record.key);
  if (keys.length)
    await writeTable(
      table,
      records.filter((record) => !matches(record))
    );
  return keys;
};

class DatabaseService {
  static async getAllRecords(table: string): Promise<any[]> {
    return readForDisplay(table as TableName);
  }

  /**
   * Every record, for work that takes a missing one as deleted. Fails without
   * the library folder, where getAllRecords has an empty list to show.
   */
  static readAllRecords(table: string): Promise<any[]> {
    return readTable(table as TableName);
  }

  static async getRecord(key: string, table: string): Promise<any> {
    const records = await readShared(table as TableName);
    const record = records.find((item) => item.key === key);
    // A copy: the list may be shared with others who asked.
    return record ? structuredClone(record) : null;
  }

  static async getAllRecordKeys(table: string): Promise<string[]> {
    return (await this.getAllRecords(table)).map((record) => record.key);
  }

  static async getRecordsByBookKey(
    bookKey: string,
    table: string
  ): Promise<any[]> {
    return this.getRecordsByBookKeys([bookKey], table);
  }

  static async getRecordsByBookKeys(
    bookKeys: string[],
    table: string
  ): Promise<any[]> {
    const wanted = new Set(bookKeys);
    return (await this.getAllRecords(table)).filter((record) =>
      wanted.has(record.bookKey)
    );
  }

  static async getRecordsByKeys(
    keys: string[],
    table: string
  ): Promise<any[]> {
    if (!keys.length) return [];
    const records = await this.getAllRecords(table);
    const byKey = new Map(records.map((record) => [record.key, record]));
    return [...new Set(keys)].flatMap((key) => byKey.get(key) ?? []);
  }

  static saveRecord(
    record: any,
    table: string,
    mark = true
  ): Promise<void> {
    return inTurn(table, async () => {
      if (isFolderMode()) {
        await editFile(table as TableName, (file) => {
          if (!file.replace(record))
            file.add([table === "books" ? { ...record, cover: "" } : record]);
          return true;
        });
      } else {
        const records = await readStoredList(table);
        const at = records.findIndex((item) => item.key === record.key);
        if (at < 0) records.push(record);
        else records[at] = record;
        await writeTable(table as TableName, records);
      }
      if (mark) markRecords(table, [record.key], "save");
    });
  }

  /** Adds records whose key isn't there yet and says how many. */
  static addNewRecords(records: any[], table: string): Promise<number> {
    if (!records.length) return Promise.resolve(0);
    return inTurn(table, async () => {
      const known = new Set(
        (await readTable(table as TableName)).map((record) => record.key)
      );
      const added = records.filter(({ key }) => {
        const isNew = !known.has(key);
        known.add(key);
        return isNew;
      });
      if (!added.length) return 0;
      if (isFolderMode())
        await editFile(table as TableName, (file) => {
          file.add(added);
          return true;
        });
      else
        await writeTable(table as TableName, [
          ...(await readStoredList(table)),
          ...added,
        ]);
      markRecords(
        table,
        added.map((record) => record.key),
        "save"
      );
      return added.length;
    });
  }

  static updateRecord(
    record: any,
    table: string,
    mark = true
  ): Promise<void> {
    return inTurn(table, async () => {
      if (isFolderMode()) {
        await editFile(table as TableName, (file) => file.replace(record));
      } else {
        const records = await readStoredList(table);
        const at = records.findIndex((item) => item.key === record.key);
        if (at >= 0) {
          records[at] = record;
          await writeTable(table as TableName, records);
        }
      }
      if (mark) markRecords(table, [record.key], "update");
    });
  }

  /**
   * Changes many records in one go. `change` gives the new record, or null
   * for one that stays as it is.
   */
  static changeRecords(
    table: string,
    change: (record: any) => any | null,
    mark = true
  ): Promise<void> {
    return inTurn(table, async () => {
      const changed = (await readTable(table as TableName))
        .map(change)
        .filter(Boolean);
      if (!changed.length) return;
      if (isFolderMode()) {
        await editFile(table as TableName, (file) => {
          changed.forEach((record) => file.replace(record));
          return true;
        });
      } else {
        const byKey = new Map(changed.map((record) => [record.key, record]));
        const records = await readStoredList(table);
        await writeTable(
          table as TableName,
          records.map((record) => byKey.get(record.key) || record)
        );
      }
      if (mark)
        markRecords(
          table,
          changed.map((record) => record.key),
          "update"
        );
    });
  }

  static deleteRecord(key: string, table: string, mark = true): Promise<void> {
    return inTurn(table, async () => {
      const removed = await removeWhere(
        table as TableName,
        (record) => record.key === key
      );
      if (mark) markRecords(table, removed, "delete");
    });
  }

  static deleteRecordsByBookKey(
    bookKey: string,
    table: string
  ): Promise<void> {
    return inTurn(table, async () => {
      const removed = await removeWhere(
        table as TableName,
        (record) => record.bookKey === bookKey
      );
      markRecords(table, removed, "delete");
    });
  }

  static saveAllRecords(
    records: any[],
    table: string,
    mark = true
  ): Promise<void> {
    return this.rewriteRecords(table, () => records, mark);
  }

  /**
   * Makes a new list out of the one that is there, with no other change in
   * between. Never build it from getAllRecords: that can be empty just
   * because the folder couldn't be opened.
   */
  static rewriteRecords(
    table: string,
    change: (records: any[]) => any[],
    mark = true
  ): Promise<void> {
    return inTurn(table, async () => {
      const before = await readTable(table as TableName);
      const records = change([...before]);
      await writeTable(
        table as TableName,
        table === "books" && isFolderMode()
          ? withFolderCovers(records, before)
          : records
      );
      if (!mark) return;
      const kept = new Set(records.map((record) => record.key));
      markRecords(table, [...kept], "save");
      markRecords(
        table,
        before.map((record) => record.key).filter((key) => !kept.has(key)),
        "delete"
      );
    });
  }

  static deleteAllRecords(table: string, mark = true): Promise<void> {
    return this.saveAllRecords([], table, mark);
  }

  /** The table as an SQLite file, for a backup. Fails when it can't be read. */
  static async getDbBuffer(table: string): Promise<ArrayBuffer> {
    const records = await readTable(table as TableName);
    return makeTableFile(
      table === "books" ? records.map((b) => ({ ...b, cover: "" })) : records,
      table as TableName
    );
  }
}

export default DatabaseService;
