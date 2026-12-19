/**
 * Settings and small app data kept in localStorage.
 *
 * Open replacement for Koodo's closed `ConfigService`. It reads and writes
 * the same keys in the same format, so existing data keeps working.
 *
 * Shapes:
 * - reader config: one JSON object under "readerConfig"
 * - list config:   a JSON array under its own key (newest first)
 * - object config: a JSON object of id → value under its own key
 * - map config:    a JSON object of id → string[] under its own key
 *
 * Every change also records a time in "syncRecord", which sync uses to
 * decide which side is newer.
 */

/** Reader settings that can be set per book ("separate style" books). */
export const PER_BOOK_READER_KEYS = [
  "backgroundColor",
  "textColor",
  "fontSize",
  "margin",
  "pageGap",
  "letterSpacing",
  "paraSpacing",
  "scale",
  "brightness",
  "fontFamily",
  "subFontFamily",
  "lineHeight",
  "textAlign",
  "textOrientation",
  "convertChinese",
  "selectAction",
  "fullTranslationMode",
  "readerMode",
  "pdfReaderMode",
  "isBold",
  "isIndent",
  "isSliding",
  "isUnderline",
  "isShadow",
  "isItalic",
  "isInvert",
  "isBionic",
  "isHyphenation",
  "isOrphanWidow",
  "isKeepPDFBackground",
  "isAllowScript",
  "isStartFromEven",
];

export interface SyncRecordKey {
  type: string;
  /** Spelled this way in stored data; keep it. */
  catergory: string;
  name: string;
  key: string;
}
export interface SyncRecord {
  operation: "save" | "update" | "delete" | "";
  time: number;
}

const SYNC_RECORD_KEY = "syncRecord";
const PLATFORM = "browser";

const parse = <T>(text: string | null, fallback: T): T => {
  if (!text) return fallback;
  try {
    const value = JSON.parse(text);
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

/** The book open in the reader, if any (set by the reader page). */
const currentBookKey = (): string =>
  typeof window !== "undefined" ? (window as any).currentBookKey || "" : "";

export class ConfigService {
  // ---- raw storage ----
  static getItem(key: string): string | null {
    return localStorage.getItem(key);
  }
  static setItem(key: string, value: string) {
    localStorage.setItem(key, value);
  }
  static removeItem(key: string) {
    localStorage.removeItem(key);
  }

  // ---- reader settings ----
  private static usesBookStyle(key: string) {
    const book = currentBookKey();
    return (
      !!book &&
      PER_BOOK_READER_KEYS.includes(key) &&
      this.getAllListConfig("seperateStyleBooks").includes(book)
    );
  }
  static getReaderConfig(key: string): any {
    if (this.usesBookStyle(key)) {
      return this.getObjectConfig(currentBookKey(), "seperateStyleConfig", {})[key];
    }
    return parse<Record<string, any>>(this.getItem("readerConfig"), {})[key];
  }
  static setReaderConfig(key: string, value: any, record = true) {
    if (this.usesBookStyle(key)) {
      const book = currentBookKey();
      const config = this.getObjectConfig(book, "seperateStyleConfig", {});
      config[key] = value;
      this.setObjectConfig(book, config, "seperateStyleConfig", record);
      return;
    }
    const config = parse<Record<string, any>>(this.getItem("readerConfig"), {});
    config[key] = value;
    this.setItem("readerConfig", JSON.stringify(config));
    if (record) {
      this.setSyncRecord(
        { type: "config", catergory: "readerConfig", name: PLATFORM, key },
        { operation: "update", time: Date.now() }
      );
    }
  }

  // ---- list config ----
  static getAllListConfig(name: string): any[] {
    const text = this.getItem(name);
    if (!text || text === "{}") return [];
    const value = parse<any>(text, []);
    return Array.isArray(value) ? value : [];
  }
  static setAllListConfig(list: any[], name: string, record = true) {
    this.setItem(name, JSON.stringify(list));
    if (record) {
      this.setSyncRecord(
        { type: "config", catergory: "listConfig", name: "general", key: name },
        { operation: "update", time: Date.now() }
      );
    }
  }
  /** Moves (or adds) an item to the front of the list. */
  static setListConfig(item: any, name: string) {
    const list = this.getAllListConfig(name).filter((value) => value !== item);
    list.unshift(item);
    this.setAllListConfig(list, name);
  }
  static deleteListConfig(item: any, name: string) {
    const list = this.getAllListConfig(name);
    const index = list.indexOf(item);
    if (index > -1) list.splice(index, 1);
    this.setAllListConfig(list, name);
  }

  // ---- object config ----
  static getAllObjectConfig(name: string): Record<string, any> {
    return parse<Record<string, any>>(this.getItem(name), {});
  }
  static setAllObjectConfig(value: Record<string, any>, name: string) {
    this.setItem(name, JSON.stringify(value));
  }
  static getObjectConfig(id: string, name: string, fallback?: any): any {
    return this.getAllObjectConfig(name)[id] || fallback;
  }
  static setObjectConfig(id: string, value: any, name: string, record = true) {
    const all = this.getAllObjectConfig(name);
    all[id] = value;
    if (record) {
      this.setSyncRecord(
        { type: "config", catergory: "objectConfig", name, key: id },
        { operation: "update", time: Date.now() }
      );
    }
    this.setAllObjectConfig(all, name);
  }
  static deleteObjectConfig(id: string, name: string) {
    const all = this.getAllObjectConfig(name);
    delete all[id];
    this.setSyncRecord(
      { type: "config", catergory: "objectConfig", name, key: id },
      { operation: "delete", time: Date.now() }
    );
    this.setAllObjectConfig(all, name);
  }

  // ---- map config (id → string[]) ----
  static getAllMapConfig(name: string): Record<string, any> {
    return parse<Record<string, any>>(this.getItem(name), {});
  }
  static setAllMapConfig(value: Record<string, any>, name: string) {
    this.setItem(name, JSON.stringify(value));
  }
  static getMapConfig(id: string, name: string): any[] {
    return this.getAllMapConfig(name)[id] || [];
  }
  private static recordMap(name: string, id: string, operation: "update" | "delete") {
    this.setSyncRecord(
      { type: "config", catergory: "mapConfig", name, key: id },
      { operation, time: Date.now() }
    );
  }
  /** Adds an item to the front of map[id] unless it is there. */
  static setMapConfig(id: string, item: any, name: string) {
    const all = this.getAllMapConfig(name);
    if (all[id] === undefined) all[id] = [];
    if (item && all[id].indexOf(item) === -1) all[id].unshift(item);
    this.recordMap(name, id, "update");
    this.setAllMapConfig(all, name);
  }
  static setOneMapConfig(id: string, value: any, name: string, record = true) {
    const all = this.getAllMapConfig(name);
    all[id] = value;
    if (record) this.recordMap(name, id, "update");
    this.setAllMapConfig(all, name);
  }
  static deleteFromMapConfig(id: string, item: any, name: string) {
    const all = this.getAllMapConfig(name);
    const list: any[] = all[id] || [];
    const index = list.indexOf(item);
    if (index > -1) list.splice(index, 1);
    all[id] = list;
    this.recordMap(name, id, "update");
    this.setAllMapConfig(all, name);
  }
  /** Removes an item from every list in the map. */
  static deleteFromAllMapConfig(item: any, name: string) {
    const all = this.getAllMapConfig(name);
    Object.keys(all).forEach((id) => {
      const index = (all[id] || []).indexOf(item);
      if (index > -1) {
        all[id].splice(index, 1);
        this.recordMap(name, id, "update");
      }
    });
    this.setAllMapConfig(all, name);
  }
  static deleteMapConfig(id: string, name: string) {
    const all = this.getAllMapConfig(name);
    delete all[id];
    this.recordMap(name, id, "delete");
    this.setAllMapConfig(all, name);
  }
  /** The ids whose list contains the item. */
  static getFromAllMapConfig(item: any, name: string): string[] {
    const all = this.getAllMapConfig(name);
    return Object.keys(all).filter((id) => all[id] && all[id].indexOf(item) > -1);
  }

  // ---- change times, used by sync ----
  static syncRecordId(key: SyncRecordKey) {
    return `${key.type}.${key.catergory}.${key.name}.${key.key}`;
  }
  static getSyncRecord(key: SyncRecordKey): SyncRecord {
    return this.getAllSyncRecord()[this.syncRecordId(key)] || { operation: "", time: 0 };
  }
  static getAllSyncRecord(): Record<string, SyncRecord> {
    return parse<Record<string, SyncRecord>>(this.getItem(SYNC_RECORD_KEY), {});
  }
  static setSyncRecord(key: SyncRecordKey, record: SyncRecord) {
    const all = this.getAllSyncRecord();
    all[this.syncRecordId(key)] = record;
    this.setItem(SYNC_RECORD_KEY, JSON.stringify(all));
  }
  static setAllSyncRecord(records: Record<string, SyncRecord>) {
    this.setItem(SYNC_RECORD_KEY, JSON.stringify(records));
  }
}

export default ConfigService;
