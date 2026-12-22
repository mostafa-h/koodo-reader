import { ConfigService } from "../core";
import localforage from "localforage";
import BookModel from "../../models/Book";
import toast from "react-hot-toast";
import DatabaseService from "../storage/databaseService";
import Book from "../../models/Book";
import i18n from "../../i18n";
import { LocalFileManager } from "./localFile";
import { isEngineFormat } from "../../engine/metadata";
import { isTauri } from "../opds/httpFetch";

/** Every book opens in the reader page at /read/<key>. */
const readerRoute = (_book: BookModel) => "read";
declare var window: any;

class BookUtil {
  /** True once the app itself showed the reader in this window. */
  static openedInWindow = false;

  static async addBook(key: string, format: string, buffer: ArrayBuffer) {
    // for both original books and cached boks
    if (ConfigService.getItem("isUseLocal") === "yes") {
      await LocalFileManager.saveFile(key + "." + format, buffer, "book");
    } else {
      await localforage.setItem(key, buffer);
    }
  }
  static async deleteBook(key: string, format: string) {
    try {
      if (ConfigService.getItem("isUseLocal") === "yes") {
        return LocalFileManager.deleteFile(key + "." + format, "book");
      } else {
        return localforage.removeItem(key);
      }
    } catch (error) {
      console.error("delete book error:", error);
      throw error;
    }
  }
  static isBookExist(
    key: string,
    format: string,
    bookPath: string,
    bookSize?: number
  ) {
    return new Promise<boolean>((resolve, reject) => {
      if (ConfigService.getItem("isUseLocal") === "yes") {
        LocalFileManager.fileExists(key + "." + format, "book").then(
          (exists) => {
            resolve(exists);
          },
          reject
        );
      } else {
        localforage.getItem(key).then((result) => {
          if (result) {
            resolve(true);
          } else {
            resolve(false);
          }
        }, reject);
      }
    });
  }
  static fetchBook(
    key: string,
    format: string,
    isArrayBuffer: boolean = false,
    bookPath: string
  ) {
    if (ConfigService.getItem("isUseLocal") === "yes") {
      return LocalFileManager.readFile(
        key + "." + format,
        "book"
      ) as Promise<ArrayBuffer>;
    } else {
      return localforage.getItem(key) as Promise<ArrayBuffer>;
    }
  }
  static fetchAllBooks(Books: BookModel[]) {
    return Books.map((item) => {
      return this.fetchBook(
        item.key,
        item.format.toLowerCase(),
        true,
        item.path
      );
    });
  }
  static async redirectBook(book: BookModel) {
    let toastId = "offline-book-" + book.key;
    if (!isEngineFormat(book.format)) {
      // UMD, CHM, DJVU, CBR and the like were read by Koodo's closed engine.
      toast.error(
        i18n.t("This format can't be opened any more") +
          ": " +
          book.format.toUpperCase(),
        { id: toastId }
      );
      return;
    }

    let exists = false;
    try {
      exists = await this.isBookExist(
        book.key,
        book.format.toLowerCase(),
        book.path,
        book.size
      );
    } catch (error) {
      console.error("Could not look for the book file", error);
    }
    if (!exists) {
      toast.error(i18n.t("Book not exists"), { id: toastId });
      return;
    }

    let ref = readerRoute(book);

    if (isTauri()) {
      // The Tauri window ignores window.open, so the reader takes the
      // library's place and its exit button goes back.
      BookUtil.openedInWindow = true;
      window.location.hash = `#/${ref}/${book.key}`;
    } else {
      window.open(
        `${window.location.href.split("#")[0]}#/${ref}/${book.key}?title=${
          book.name
        }&file=${book.key}`
      );
    }
  }
  static getBookUrl(book: BookModel) {
    let ref = readerRoute(book);
    return `/${ref}/${book.key}`;
  }
  static reloadBooks(currentBook: BookModel) {
    window.location.reload();
  }
  static async isBookOffline(key: string) {
    let book: Book = await DatabaseService.getRecord(key, "books");
    if (!book) {
      return true;
    }
    return await this.isBookExist(
      key,
      book.format.toLowerCase(),
      book.path,
      book.size
    );
  }
  static async getBookNamesMapByKeys(bookKeys: string[]) {
    if (bookKeys.length === 0) {
      return {};
    }
    let books: Book[] = (await DatabaseService.getAllRecords("books")) || [];
    let map: { [key: string]: string } = {};
    for (let book of books) {
      if (bookKeys.includes(book.key)) {
        map[book.key] = book.name;
      }
    }
    return map;
  }
  static async getBookKeysWithSort(sortField: string, orderField: string) {
    let books: Book[] = (await DatabaseService.getAllRecords("books")) || [];
    if (sortField === "name") {
      books.sort((a, b) => {
        const comparison = a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
        return orderField === "ASC" ? comparison : -comparison;
      });
      return books.map((item) => {
        return { key: item.key };
      });
    } else if (sortField === "author") {
      books.sort((a, b) => {
        const comparison = a.author.localeCompare(b.author, undefined, {
          numeric: true,
          sensitivity: "base",
        });
        return orderField === "ASC" ? comparison : -comparison;
      });
      return books.map((item) => {
        return { key: item.key };
      });
    } else if (sortField === "key") {
      if (orderField === "DESC") {
        books = books.reverse();
      }
      return books.map((item) => {
        return { key: item.key };
      });
    } else {
      books.sort((a, b) => {
        const comparison =
          ((a as any)[sortField] || 0) - ((b as any)[sortField] || 0);
        return orderField === "ASC" ? comparison : -comparison;
      });
      return books.map((item) => {
        return { key: item.key };
      });
    }
  }
  static async getBookByMd5(md5: string) {
    let books: Book[] = (await DatabaseService.getAllRecords("books")) || [];
    for (let book of books) {
      if (book.md5 === md5) {
        return book;
      }
    }
    return null;
  }
  static async getPDFBookByMd5(md5: string) {
    if (!md5) {
      return null;
    }
    let books: Book[] = (await DatabaseService.getAllRecords("books")) || [];
    for (let book of books) {
      if (book.md5 && book.md5.includes(md5)) {
        return book;
      }
    }
    return null;
  }
  static async searchBooksByKeyword(keyword: string) {
    let books: Book[] = (await DatabaseService.getAllRecords("books")) || [];
    let results: Book[] = [];
    const lowerKeyword = keyword.toLowerCase();
    for (let book of books) {
      if (
        book.name?.toLowerCase().includes(lowerKeyword) ||
        book.author?.toLowerCase().includes(lowerKeyword) ||
        book.key?.toLowerCase().includes(lowerKeyword)
      ) {
        results.push(book);
      }
    }
    return results;
  }
}

export default BookUtil;
