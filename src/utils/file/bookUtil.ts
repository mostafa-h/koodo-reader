/** Book files, finding books, and opening them. */
import localforage from "localforage";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { isEngineFormat } from "../../engine/metadata";
import type Book from "../../models/Book";
import { isTauri } from "../opds/httpFetch";
import DatabaseService, { isFolderMode } from "../storage/databaseService";
import { LocalFileManager } from "./localFile";

const FOLDER = "book";
const fileOf = (key: string, format: string) =>
  `${key}.${format.toLowerCase()}`;

let storedKeys: Promise<Set<string>> | null = null;

/** The app's storage keys. A page of books asks together: one answer. */
const getStoredKeys = () => {
  storedKeys ??= localforage
    .keys()
    .then((keys) => new Set(keys))
    .finally(() => (storedKeys = null));
  return storedKeys;
};

/** As people sort: 2 before 10, small and capital letters alike. */
const compareText = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

class BookUtil {
  /** The reader took over the app's own window, so leaving it goes back. */
  static openedInWindow = false;

  /** Fails when the file could not be stored. */
  static async addBook(key: string, format: string, buffer: ArrayBuffer) {
    if (!isFolderMode()) {
      await localforage.setItem(key, buffer);
      return;
    }
    if (!(await LocalFileManager.saveFile(fileOf(key, format), buffer, FOLDER)))
      throw new Error("The book could not be written to the library folder");
  }

  static async deleteBook(key: string, format: string): Promise<void> {
    if (isFolderMode())
      await LocalFileManager.deleteFile(fileOf(key, format), FOLDER);
    else await localforage.removeItem(key);
  }

  static fetchBook(key: string, format: string): Promise<ArrayBuffer | null> {
    return isFolderMode()
      ? LocalFileManager.readFile(fileOf(key, format), FOLDER)
      : localforage.getItem<ArrayBuffer>(key);
  }

  static fetchAllBooks(books: Book[]): Promise<ArrayBuffer | null>[] {
    return books.map((book) => this.fetchBook(book.key, book.format));
  }

  static async isBookExist(key: string, format: string): Promise<boolean> {
    return isFolderMode()
      ? LocalFileManager.fileExists(fileOf(key, format), FOLDER)
      : (await getStoredKeys()).has(key);
  }

  static async isBookOffline(key: string): Promise<boolean> {
    const book = await DatabaseService.getRecord(key, "books");
    return book ? this.isBookExist(key, book.format) : true;
  }

  static async redirectBook(book: Book): Promise<void> {
    const id = `offline-book-${book.key}`;
    if (!isEngineFormat(book.format)) {
      toast.error(
        `${i18n.t("This format can't be opened any more")}: ${book.format.toUpperCase()}`,
        { id }
      );
      return;
    }
    if (!(await this.isBookExist(book.key, book.format))) {
      toast.error(i18n.t("Book not exists"), { id });
      return;
    }
    if (isTauri()) {
      this.openedInWindow = true;
      window.location.hash = `#/read/${book.key}`;
      return;
    }
    const page = window.location.href.split("#")[0];
    // Only what would end the title early.
    const title = book.name.replace(/[%&#]/g, encodeURIComponent);
    window.open(`${page}#/read/${book.key}?title=${title}&file=${book.key}`);
  }

  static async getBookNamesMapByKeys(
    keys: string[]
  ): Promise<Record<string, string>> {
    const books = await DatabaseService.getRecordsByKeys(keys, "books");
    return Object.fromEntries(books.map((book) => [book.key, book.name]));
  }

  static async getBookKeysWithSort(
    field: string,
    order: string
  ): Promise<{ key: string }[]> {
    const books = await DatabaseService.getAllRecords("books");
    const isDown = order === "DESC";
    if (field === "key") {
      if (isDown) books.reverse();
    } else {
      const compare =
        field === "name" || field === "author"
          ? (a: any, b: any) => compareText(a[field] || "", b[field] || "")
          : (a: any, b: any) => (Number(a[field]) || 0) - (Number(b[field]) || 0);
      books.sort((a, b) => (isDown ? compare(b, a) : compare(a, b)));
    }
    return books.map(({ key }) => ({ key }));
  }

  static async getBookByMd5(md5: string): Promise<Book | null> {
    const books = await DatabaseService.getAllRecords("books");
    return books.find((book) => book.md5 === md5) || null;
  }

  static async getPDFBookByMd5(part: string): Promise<Book | null> {
    if (!part) return null;
    const books = await DatabaseService.getAllRecords("books");
    return books.find((book) => book.md5?.includes(part)) || null;
  }

  static async searchBooksByKeyword(word: string): Promise<any[]> {
    const wanted = word.toLowerCase();
    return (await DatabaseService.getAllRecords("books")).filter((book) =>
      [book.name, book.author, book.key].some((text) =>
        text?.toLowerCase().includes(wanted)
      )
    );
  }
}

export default BookUtil;
