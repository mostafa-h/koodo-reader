import type BookModel from "../../models/Book";
import CoverUtil from "../file/coverUtil";
import DatabaseService from "../storage/databaseService";
import { httpFetch } from "../opds/httpFetch";
import { authorSurnames, isSameBook, toIsbn13 } from "./matching";
import { OpenLibraryResult, searchOpenLibrary } from "./openLibrary";

/** Finds covers for library books on Open Library. */

export type CoverSearch = (
  query: string,
  limit?: number
) => Promise<OpenLibraryResult[]>;

export interface CoverTarget {
  name?: string;
  author?: string;
  isbn?: string;
}

/** The same picture in Open Library's large size, or a 404 if it is gone. */
export const largeCover = (url: string) =>
  url
    .replace(/^http:/, "https:")
    .replace(
      /^(https:\/\/covers\.openlibrary\.org\/b\/id\/\d+)-[SM]\.jpg$/,
      "$1-L.jpg?default=false"
    );

/**
 * The cover address for a book, or undefined. Looks by ISBN first, then by
 * title and author. A title alone is never enough: it would put another
 * book's cover on this one.
 */
export const findCoverUrl = async (
  book: CoverTarget,
  search: CoverSearch = searchOpenLibrary
): Promise<string | undefined> => {
  const isbn = toIsbn13(book.isbn);
  if (isbn) {
    const byIsbn = (await search(isbn, 5)).find((result) => result.cover);
    if (byIsbn) return byIsbn.cover;
  }
  const title = (book.name || "").trim();
  if (!title || !authorSurnames(book.author).length) return undefined;
  // "Moby-Dick; or, The Whale" is "Moby-Dick".
  const mainTitle = (value: string) => value.split(";")[0];
  const wanted = { title: mainTitle(title), author: book.author };
  const found = await search(`${title} ${book.author}`, 10);
  // ISBNs are left out: another edition of the same book is fine.
  return found.find(
    (result) =>
      result.cover &&
      authorSurnames(result.author).length > 0 &&
      isSameBook(wanted, {
        title: mainTitle(result.title),
        author: result.author,
      })
  )?.cover;
};

const download = async (url: string): Promise<string> => {
  const response = await httpFetch(url);
  if (!response.ok) throw new Error(`Cover: ${response.status}`);
  const blob = await response.blob();
  if (!blob.type.startsWith("image/") || blob.size < 500)
    throw new Error("Not a picture");
  return CoverUtil.blobToBase64(blob);
};

/** The large picture as a data URL, or the size given when it can't be had. */
export const downloadCover = async (url: string): Promise<string> => {
  const large = largeCover(url);
  try {
    return await download(large);
  } catch (error) {
    if (large === url) throw error;
    return download(url);
  }
};

/** Stores a cover picture (data URL) for a library book. */
export const saveBookCover = async (book: BookModel, dataUrl: string) => {
  // The old picture can have another file type, and would be found first.
  await CoverUtil.deleteCover(book.key);
  book.cover = dataUrl;
  await CoverUtil.addCover(book);
  await DatabaseService.updateRecord(book, "books");
};

export type CoverOutcome = "added" | "kept" | "missing" | "failed";

export interface CoverRun {
  isCancelled: () => boolean;
  onDone: (book: BookModel, outcome: CoverOutcome) => void;
  replace: boolean;
}

/** One book after the other, to go easy on Open Library. */
export const getCovers = async (keys: string[], run: CoverRun) => {
  for (const key of keys) {
    if (run.isCancelled()) return;
    const book: BookModel | null = await DatabaseService.getRecord(key, "books");
    if (!book) continue;
    let outcome: CoverOutcome;
    try {
      if (!run.replace && (await CoverUtil.isCoverExist(book))) {
        outcome = "kept";
      } else {
        const url = await findCoverUrl(book);
        if (url) {
          const picture = await downloadCover(url);
          if (run.isCancelled()) return;
          await saveBookCover(book, picture);
          outcome = "added";
        } else {
          outcome = "missing";
        }
      }
    } catch (error) {
      console.error("Could not get a cover", error);
      outcome = "failed";
    }
    run.onDone(book, outcome);
  }
};
