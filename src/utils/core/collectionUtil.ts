import type { ConfigService as ConfigServiceType } from "./configService";

/**
 * Collections: several book files grouped as one title (e.g. volumes of a
 * series). Open replacement for Koodo's closed `CollectionUtil`.
 *
 * Stored under "bookCollection" as { [key]: { key, name, books: string[] } }.
 * A collection's key is also used like a book key in favourites, shelves,
 * trash and recent lists.
 */
export class Collection {
  constructor(
    public key: string,
    public name: string,
    public books: string[]
  ) {}
}

/** A book-shaped placeholder so a collection can sit in book lists. */
class CollectionBook {
  constructor(
    public key: string,
    public name: string,
    public author = "",
    public description = "",
    public md5 = "",
    public cover = "",
    public format = "COLLECTION",
    public publisher = "",
    public size = 0,
    public page = 0,
    public path = "",
    public charset = "",
    public published = "",
    public modified = "",
    public identifier = "",
    public language = "",
    public subject = "",
    public rights = "",
    public isbn = "",
    public layout = ""
  ) {}
}

const STORE = "bookCollection";

const percentageOf = (record: any) => {
  const value = parseFloat(record?.percentage || "0");
  return isNaN(value) ? 0 : value;
};

export class CollectionUtil {
  private ConfigService: typeof ConfigServiceType;
  // Parsed collections, rebuilt whenever the stored text changes.
  private raw: string | null = null;
  private cache: Record<string, Collection> | null = null;
  private bookMap: Record<string, string> | null = null;
  private deletedRaw: string | null = null;
  private deletedSet: Record<string, boolean> | null = null;

  constructor(configService: typeof ConfigServiceType) {
    this.ConfigService = configService;
  }

  clearCache() {
    this.raw = null;
    this.cache = null;
    this.bookMap = null;
    this.deletedRaw = null;
    this.deletedSet = null;
  }

  getAllCollections(): Record<string, Collection> {
    const text = this.ConfigService.getItem(STORE) || "{}";
    if (text !== this.raw || !this.cache) {
      this.raw = text;
      this.bookMap = null;
      let stored: Record<string, any> = {};
      try {
        stored = JSON.parse(text) || {};
      } catch {
        stored = {};
      }
      this.cache = {};
      for (const key in stored) {
        const item = stored[key] || {};
        this.cache[key] = new Collection(
          item.key || key,
          typeof item.name === "string" ? item.name : "",
          Array.isArray(item.books) ? item.books.filter((b: any) => typeof b === "string") : []
        );
      }
    }
    return this.cache;
  }
  getCollectionList(): Collection[] {
    return Object.values(this.getAllCollections());
  }
  getCollectionKeys(): string[] {
    return Object.keys(this.getAllCollections());
  }
  isCollection(key: string): boolean {
    return !!key && Object.prototype.hasOwnProperty.call(this.getAllCollections(), key);
  }
  getCollection(key: string): Collection | null {
    if (!key) return null;
    const all = this.getAllCollections();
    return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
  }
  /** The collection a book belongs to, if any. */
  getCollectionByBook(bookKey: string): Collection | null {
    if (!bookKey) return null;
    const all = this.getAllCollections();
    if (!this.bookMap) {
      const map: Record<string, string> = {};
      for (const key in all) all[key].books.forEach((book) => (map[book] = key));
      this.bookMap = map;
    }
    const key = this.bookMap[bookKey];
    return key ? this.getCollection(key) : null;
  }
  /** True when the key (book or collection) is in the trash. */
  isDeletedKey(key: string): boolean {
    if (!key) return false;
    const text = this.ConfigService.getItem("deletedBooks") || "[]";
    if (text !== this.deletedRaw || !this.deletedSet) {
      this.deletedRaw = text;
      this.deletedSet = {};
      try {
        const list = JSON.parse(text) || [];
        if (Array.isArray(list)) {
          list.forEach((item) => {
            if (typeof item === "string") this.deletedSet![item] = true;
          });
        }
      } catch {
        this.deletedSet = {};
      }
    }
    return !!this.deletedSet[key];
  }
  isCollectionDeleted(key: string) {
    return this.isDeletedKey(key);
  }
  getActiveCollectionByBook(bookKey: string): Collection | null {
    const collection = this.getCollectionByBook(bookKey);
    return collection && !this.isCollectionDeleted(collection.key) ? collection : null;
  }
  /** The key to put in "recent books": the collection's if the book is in one. */
  getRecentBookKey(bookKey: string): string {
    return this.getActiveCollectionByBook(bookKey)?.key || bookKey;
  }
  getCollectionAsBook(collection: Collection) {
    return new CollectionBook(collection.key, collection.name);
  }
  isCollectionFavorite(collection: Collection): boolean {
    const favorites = this.ConfigService.getAllListConfig("favoriteBooks");
    return (
      favorites.includes(collection.key) ||
      collection.books.some((book) => favorites.includes(book))
    );
  }
  /** In any shelf, or in the given shelf (by itself or through its books). */
  isCollectionInShelf(collection: Collection, shelf?: string): boolean {
    if (this.ConfigService.getFromAllMapConfig(collection.key, "shelfList").length > 0)
      return true;
    if (shelf) {
      const books = this.ConfigService.getMapConfig(shelf, "shelfList") || [];
      return books.includes(collection.key) || collection.books.some((b) => books.includes(b));
    }
    return collection.books.some(
      (book) => this.ConfigService.getFromAllMapConfig(book, "shelfList").length > 0
    );
  }
  getActiveCollectionByBookInShelf(bookKey: string, shelf?: string): Collection | null {
    const collection = this.getActiveCollectionByBook(bookKey);
    if (!collection || !shelf) return collection;
    const books = this.ConfigService.getMapConfig(shelf, "shelfList") || [];
    return books.includes(collection.key) || collection.books.some((b) => books.includes(b))
      ? collection
      : null;
  }
  isCollectionNameExists(name: string, exceptKey?: string): boolean {
    const wanted = (name || "").trim();
    if (!wanted) return false;
    const all = this.getAllCollections();
    return Object.keys(all).some((key) => key !== exceptKey && all[key].name.trim() === wanted);
  }
  generateCollectionKey(): string {
    let key = String(Date.now());
    while (this.isCollection(key)) key = String(Number(key) + 1);
    return key;
  }
  createCollection(name: string, bookKeys?: string[]): Collection | null {
    const trimmed = (name || "").trim();
    if (!trimmed || this.isCollectionNameExists(trimmed)) return null;
    this.getAllCollections();
    const collection = new Collection(this.generateCollectionKey(), trimmed, []);
    this.cache![collection.key] = collection;
    this.saveCollection(collection);
    if (bookKeys && bookKeys.length > 0) this.addBooksToCollection(collection.key, bookKeys);
    return collection;
  }
  updateCollection(key: string, name: string): boolean {
    const collection = this.getCollection(key);
    const trimmed = (name || "").trim();
    if (!collection || !trimmed || this.isCollectionNameExists(trimmed, key)) return false;
    collection.name = trimmed;
    this.saveCollection(collection);
    return true;
  }
  /** Adds books, moving them out of any other collection. */
  addBooksToCollection(key: string, bookKeys: string[]) {
    const target = this.getCollection(key);
    if (!target) return { added: 0, movedFrom: [] as string[] };
    const all = this.getAllCollections();
    const movedFrom: string[] = [];
    let added = 0;
    for (const book of bookKeys) {
      if (!book || this.isCollection(book)) continue;
      for (const otherKey in all) {
        if (otherKey === key) continue;
        const other = all[otherKey];
        const index = other.books.indexOf(book);
        if (index > -1) {
          other.books.splice(index, 1);
          this.saveCollection(other);
          if (!movedFrom.includes(other.name)) movedFrom.push(other.name);
        }
      }
      if (!target.books.includes(book)) {
        target.books.push(book);
        added++;
      }
    }
    this.saveCollection(target);
    return { added, movedFrom };
  }
  removeBooksFromCollection(key: string, bookKeys: string[]): number {
    const collection = this.getCollection(key);
    if (!collection) return 0;
    let removed = 0;
    bookKeys.forEach((book) => {
      const index = collection.books.indexOf(book);
      if (index > -1) {
        collection.books.splice(index, 1);
        removed++;
      }
    });
    if (removed > 0) this.saveCollection(collection);
    return removed;
  }
  removeBooksFromAllCollections(bookKeys: string[]): number {
    const remove = new Set(bookKeys);
    let removed = 0;
    for (const collection of Object.values(this.getAllCollections())) {
      const kept = collection.books.filter((book) => !remove.has(book));
      if (kept.length !== collection.books.length) {
        removed += collection.books.length - kept.length;
        collection.books = kept;
        this.saveCollection(collection);
      }
    }
    return removed;
  }
  /** Deletes the collection; its books stay in the library. */
  dissolveCollection(key: string): boolean {
    if (!this.getCollection(key)) return false;
    this.ConfigService.deleteObjectConfig(key, STORE);
    for (const list of ["favoriteBooks", "deletedBooks", "topBooks", "recentBooks"]) {
      this.ConfigService.deleteListConfig(key, list);
    }
    this.ConfigService.deleteFromAllMapConfig(key, "shelfList");
    this.ConfigService.deleteObjectConfig(key, "recordLocation");
    this.syncRawCache();
    if (this.cache) delete this.cache[key];
    this.bookMap = null;
    return true;
  }
  /** Average progress of the collection's books, 0–1. */
  getCollectionPercentageNumber(collection: Collection): number {
    if (!collection.books.length) return 0;
    const total = collection.books.reduce(
      (sum, book) =>
        sum + percentageOf(this.ConfigService.getObjectConfig(book, "recordLocation", {})),
      0
    );
    return total / collection.books.length;
  }
  getCollectionPercentage(collection: Collection): string {
    return collection.books.length ? String(this.getCollectionPercentageNumber(collection)) : "";
  }
  getCollectionReadingStatus(collection: Collection): "unread" | "reading" | "finished" {
    if (!collection.books.length) return "unread";
    let finished = 0;
    let started = 0;
    collection.books.forEach((book) => {
      const p = percentageOf(this.ConfigService.getObjectConfig(book, "recordLocation", {}));
      if (p >= 1) finished++;
      else if (p > 0) started++;
    });
    if (finished === collection.books.length) return "finished";
    return finished > 0 || started > 0 ? "reading" : "unread";
  }
  private syncRawCache() {
    this.raw = this.ConfigService.getItem(STORE) || "{}";
  }
  private saveCollection(collection: Collection) {
    this.ConfigService.setObjectConfig(
      collection.key,
      { key: collection.key, name: collection.name, books: collection.books },
      STORE
    );
    this.syncRawCache();
    this.bookMap = null;
  }
}

export default CollectionUtil;
