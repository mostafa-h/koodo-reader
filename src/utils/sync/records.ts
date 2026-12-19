import { isElectron } from "react-device-detect";
import { ConfigService } from "../core";
import DatabaseService from "../storage/databaseService";
import type { LocalChange, SnapshotEntry } from "./merge";

/**
 * Turns this device's data into sync records and writes records from the
 * server back. Books are named by file fingerprint ("md5:<hash>") so the
 * same file matches on every device, whatever its local key.
 *
 * Record ids:
 *   progress:<book>   reading position          note:<key>      note / highlight
 *   bookmark:<key>    bookmark                   word:<key>      saved word
 *   fav:<book>        favourite                  shelf:<name>    shelf members
 *   catalog:<id>      Wishlist / Read entry      config:<key>    small settings
 *   reader:<key>      reading goals
 */

export interface BookIndex {
  keyToId: Map<string, string>;
  idToKey: Map<string, string>;
}

export const bookIdOf = (book: { key: string; md5?: string }) =>
  book.md5 ? "md5:" + book.md5 : "key:" + book.key;

export const buildBookIndex = async (): Promise<BookIndex> => {
  const books: any[] = (await DatabaseService.getAllRecords("books")) || [];
  const keyToId = new Map<string, string>();
  const idToKey = new Map<string, string>();
  for (const book of books) {
    if (!book?.key) continue;
    const id = bookIdOf(book);
    keyToId.set(book.key, id);
    if (!idToKey.has(id)) idToKey.set(id, book.key);
  }
  return { keyToId, idToKey };
};

/** Tables whose rows belong to a book. */
const BOOK_TABLES: Record<string, string> = { note: "notes", bookmark: "bookmarks", word: "words" };
/** Small settings synced as one record each. */
const CONFIG_KEYS = ["noteTags", "opdsCatalogs", "opdsCatalogList"];
const READER_KEYS = ["dailyReadingGoal", "yearlyBookGoal"];

const prefixOf = (id: string) => id.slice(0, id.indexOf(":"));
const restOf = (id: string) => id.slice(id.indexOf(":") + 1);

/** Records whose last server value is kept to rebuild references. */
export const keepsValue = (id: string) => id.startsWith("shelf:") || id.startsWith("catalog:");

const parseItem = (key: string) => {
  const text = ConfigService.getItem(key);
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const collectLocalRecords = async (
  index: BookIndex,
  snapshot: Record<string, SnapshotEntry>
): Promise<Record<string, any>> => {
  const out: Record<string, any> = {};
  const toId = (key: string) => index.keyToId.get(key);
  // A book id that isn't on this device is kept as it came from the server.
  const isForeign = (id?: string) => !!id && !index.idToKey.has(id);

  const progress = ConfigService.getAllObjectConfig("recordLocation");
  for (const key of Object.keys(progress)) {
    const id = toId(key);
    if (id && progress[key] && typeof progress[key] === "object") out["progress:" + id] = progress[key];
  }

  for (const [prefix, table] of Object.entries(BOOK_TABLES)) {
    const rows: any[] = (await DatabaseService.getAllRecords(table)) || [];
    for (const row of rows) {
      if (!row?.key) continue;
      if (!row.bookKey) {
        out[`${prefix}:${row.key}`] = { ...row, bookKey: "" };
        continue;
      }
      const id = toId(row.bookKey);
      if (id) out[`${prefix}:${row.key}`] = { ...row, bookKey: id };
    }
  }

  for (const key of ConfigService.getAllListConfig("favoriteBooks")) {
    const id = toId(key);
    if (id) out["fav:" + id] = true;
  }

  const shelves = ConfigService.getAllMapConfig("shelfList");
  for (const name of Object.keys(shelves)) {
    const known = (shelves[name] || []).map(toId).filter(Boolean) as string[];
    const before = snapshot["shelf:" + name]?.v?.books || [];
    const foreign = before.filter(isForeign);
    out["shelf:" + name] = { books: Array.from(new Set([...known, ...foreign])).sort() };
  }

  const catalog = ConfigService.getAllObjectConfig("catalogBooks");
  for (const id of ConfigService.getAllListConfig("catalogBookList")) {
    const record = catalog[id];
    if (!record) continue;
    let linked = record.linkedBookKey ? toId(record.linkedBookKey) : undefined;
    const before = snapshot["catalog:" + id]?.v?.linkedBookKey;
    if (!linked && isForeign(before)) linked = before;
    out["catalog:" + id] = { ...record, linkedBookKey: linked };
  }

  for (const key of CONFIG_KEYS) {
    const value = parseItem(key);
    if (value !== undefined && value !== null) out["config:" + key] = value;
  }
  for (const key of READER_KEYS) {
    const value = ConfigService.getReaderConfig(key);
    if (value !== undefined && value !== null && value !== "") out["reader:" + key] = value;
  }
  return out;
};

/** Whether a server record can be written on this device now. */
export const canApplyRecord = (index: BookIndex) => (id: string, value: any) => {
  const prefix = prefixOf(id);
  if (prefix === "progress" || prefix === "fav") return index.idToKey.has(restOf(id));
  if (BOOK_TABLES[prefix]) return !value?.bookKey || index.idToKey.has(value.bookKey);
  return true;
};

/** Writes server changes on this device. */
export const applyRecordChanges = async (index: BookIndex, changes: LocalChange[]) => {
  if (!changes.length) return;
  const toKey = (id?: string) => (id ? index.idToKey.get(id) : undefined);
  const byPrefix = new Map<string, LocalChange[]>();
  for (const change of changes) {
    const prefix = prefixOf(change.id);
    byPrefix.set(prefix, [...(byPrefix.get(prefix) || []), change]);
  }

  // Notes, bookmarks, words.
  for (const [prefix, table] of Object.entries(BOOK_TABLES)) {
    const list = byPrefix.get(prefix);
    if (!list) continue;
    const rows = list.map((c) => ({
      key: restOf(c.id),
      deleted: c.deleted,
      row: c.deleted ? null : { ...c.value, key: restOf(c.id), bookKey: c.value.bookKey ? toKey(c.value.bookKey) : "" },
    }));
    if (isElectron) {
      for (const r of rows) {
        if (r.deleted) await DatabaseService.deleteRecord(r.key, table, false);
        else await DatabaseService.saveRecord(r.row, table, false);
      }
    } else {
      const all: any[] = (await DatabaseService.getAllRecords(table)) || [];
      const byKey = new Map(all.map((row) => [row.key, row]));
      for (const r of rows) {
        if (r.deleted) byKey.delete(r.key);
        else byKey.set(r.key, r.row);
      }
      await DatabaseService.saveAllRecords(Array.from(byKey.values()), table, false);
    }
  }

  const progressChanges = byPrefix.get("progress");
  if (progressChanges) {
    const all = ConfigService.getAllObjectConfig("recordLocation");
    for (const c of progressChanges) {
      const key = toKey(restOf(c.id));
      if (!key) continue;
      if (c.deleted) delete all[key];
      else all[key] = c.value;
    }
    ConfigService.setAllObjectConfig(all, "recordLocation");
  }

  const favChanges = byPrefix.get("fav");
  if (favChanges) {
    let list = ConfigService.getAllListConfig("favoriteBooks");
    for (const c of favChanges) {
      const key = toKey(restOf(c.id));
      if (!key) continue;
      list = list.filter((k) => k !== key);
      if (!c.deleted) list.unshift(key);
    }
    ConfigService.setAllListConfig(list, "favoriteBooks", false);
  }

  const shelfChanges = byPrefix.get("shelf");
  if (shelfChanges) {
    const shelves = ConfigService.getAllMapConfig("shelfList");
    let order = ConfigService.getAllListConfig("sortedShelfList");
    for (const c of shelfChanges) {
      const name = restOf(c.id);
      if (c.deleted) {
        delete shelves[name];
        order = order.filter((n) => n !== name);
        continue;
      }
      const wanted = (c.value?.books || []).map(toKey).filter(Boolean) as string[];
      const current: string[] = shelves[name] || [];
      // Keep the local order of books already there; add new ones in front.
      const kept = current.filter((k) => wanted.includes(k));
      const added = wanted.filter((k) => !current.includes(k));
      shelves[name] = [...added, ...kept];
      if (!order.includes(name)) order.push(name);
    }
    ConfigService.setAllMapConfig(shelves, "shelfList");
    ConfigService.setAllListConfig(order, "sortedShelfList", false);
  }

  const catalogChanges = byPrefix.get("catalog");
  if (catalogChanges) {
    const all = ConfigService.getAllObjectConfig("catalogBooks");
    let ids = ConfigService.getAllListConfig("catalogBookList");
    for (const c of catalogChanges) {
      const id = restOf(c.id);
      if (c.deleted) {
        delete all[id];
        ids = ids.filter((x) => x !== id);
        continue;
      }
      all[id] = { ...c.value, linkedBookKey: toKey(c.value.linkedBookKey) };
      if (!ids.includes(id)) ids.unshift(id);
    }
    ConfigService.setAllObjectConfig(all, "catalogBooks");
    ConfigService.setAllListConfig(ids, "catalogBookList", false);
    window.dispatchEvent(new Event("ebuck-catalog-change"));
  }

  for (const c of byPrefix.get("config") || []) {
    const key = restOf(c.id);
    if (!CONFIG_KEYS.includes(key)) continue;
    if (c.deleted) ConfigService.removeItem(key);
    else ConfigService.setItem(key, JSON.stringify(c.value));
  }
  for (const c of byPrefix.get("reader") || []) {
    const key = restOf(c.id);
    if (!READER_KEYS.includes(key)) continue;
    ConfigService.setReaderConfig(key, c.deleted ? "" : c.value, false);
  }
};

// ---------------------------------------------------------------------------
// Reading time. Each device uploads only the time read on it ("own"); every
// device shows its own time plus the others'. The others' share last added
// here is remembered, so it can be taken out again before the next upload.

/** Seconds per book, and per day per book. Keys are local book keys. */
export interface TimeTable {
  readingTime: Record<string, number>;
  readingStats: Record<string, Record<string, number>>;
}
export const emptyTimeTable = (): TimeTable => ({ readingTime: {}, readingStats: {} });

const splitStat = (entry: string) => {
  const at = entry.lastIndexOf("-");
  return { key: entry.substring(0, at), seconds: parseInt(entry.substring(at + 1), 10) || 0 };
};

export const readLocalTime = (): TimeTable => {
  const table = emptyTimeTable();
  const totals = ConfigService.getAllObjectConfig("readingTime");
  for (const key of Object.keys(totals)) table.readingTime[key] = Number(totals[key]) || 0;
  const stats = ConfigService.getAllMapConfig("readingStats");
  for (const date of Object.keys(stats)) {
    for (const entry of stats[date] || []) {
      const { key, seconds } = splitStat(entry);
      table.readingStats[date] = table.readingStats[date] || {};
      table.readingStats[date][key] = (table.readingStats[date][key] || 0) + seconds;
    }
  }
  return table;
};

export const writeLocalTime = (table: TimeTable) => {
  ConfigService.setAllObjectConfig(table.readingTime, "readingTime");
  const stats: Record<string, string[]> = {};
  for (const date of Object.keys(table.readingStats)) {
    const entries = Object.entries(table.readingStats[date])
      .filter(([, s]) => s > 0)
      .map(([key, s]) => `${key}-${Math.round(s)}`);
    if (entries.length) stats[date] = entries;
  }
  ConfigService.setAllMapConfig(stats, "readingStats");
};

const combine = (a: TimeTable, b: TimeTable, sign: 1 | -1): TimeTable => {
  const out: TimeTable = JSON.parse(JSON.stringify(a));
  for (const key of Object.keys(b.readingTime)) {
    out.readingTime[key] = Math.max(0, (out.readingTime[key] || 0) + sign * b.readingTime[key]);
  }
  for (const date of Object.keys(b.readingStats)) {
    out.readingStats[date] = out.readingStats[date] || {};
    for (const key of Object.keys(b.readingStats[date])) {
      out.readingStats[date][key] = Math.max(
        0,
        (out.readingStats[date][key] || 0) + sign * b.readingStats[date][key]
      );
    }
  }
  return prune(out);
};

/** Drops books and days with no time left. */
const prune = (table: TimeTable): TimeTable => {
  for (const key of Object.keys(table.readingTime)) {
    if (!(table.readingTime[key] > 0)) delete table.readingTime[key];
  }
  for (const date of Object.keys(table.readingStats)) {
    for (const key of Object.keys(table.readingStats[date])) {
      if (!(table.readingStats[date][key] > 0)) delete table.readingStats[date][key];
    }
    if (!Object.keys(table.readingStats[date]).length) delete table.readingStats[date];
  }
  return table;
};
export const addTime = (a: TimeTable, b: TimeTable) => combine(a, b, 1);
export const subtractTime = (a: TimeTable, b: TimeTable) => combine(a, b, -1);

/** Renames book keys (local key ↔ book id); unknown keys are dropped. */
export const mapTimeKeys = (table: TimeTable, map: (key: string) => string | undefined): TimeTable => {
  const out = emptyTimeTable();
  for (const key of Object.keys(table.readingTime)) {
    const k = map(key);
    if (k) out.readingTime[k] = (out.readingTime[k] || 0) + table.readingTime[key];
  }
  for (const date of Object.keys(table.readingStats)) {
    for (const key of Object.keys(table.readingStats[date])) {
      const k = map(key);
      if (!k) continue;
      out.readingStats[date] = out.readingStats[date] || {};
      out.readingStats[date][k] = (out.readingStats[date][k] || 0) + table.readingStats[date][key];
    }
  }
  return out;
};
