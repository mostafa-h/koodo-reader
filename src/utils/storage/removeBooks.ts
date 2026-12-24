/** Taking books off a shelf, into the trash, or away for good. */
import { CollectionUtil, ConfigService } from "../core";
import BookUtil from "../file/bookUtil";
import CoverUtil from "../file/coverUtil";
import { moveBooksToTrash } from "../reader/bookDrag";
import DatabaseService from "./databaseService";
import { removeCollectionToTrash } from "./libraryData";

const collectionUtil = new CollectionUtil(ConfigService);

const LISTS = ["favoriteBooks", "deletedBooks", "recentBooks", "topBooks"];
const OBJECTS = ["recordLocation", "pdfCrop", "readingTime"];

/** Keys of books and collections, with the books of the collections. */
const withBooks = (keys: string[]): string[] => {
  const all = new Set<string>();
  const add = (key: string) => {
    if (all.has(key)) return;
    all.add(key);
    collectionUtil.getCollection(key)?.books.forEach(add);
  };
  keys.forEach(add);
  return [...all];
};

/** A collection takes its books along. */
export const takeOffShelf = (keys: string[], shelf: string) => {
  const there = ConfigService.getMapConfig(shelf, "shelfList");
  withBooks(keys)
    .filter((key) => there.includes(key))
    .forEach((key) =>
      ConfigService.deleteFromMapConfig(shelf, key, "shelfList")
    );
};

/** Collections are gone afterwards; their books are in the trash. */
export const moveToTrash = (keys: string[]) =>
  keys.forEach((key) => {
    if (collectionUtil.isCollection(key)) removeCollectionToTrash(key);
    else moveBooksToTrash([key]);
  });

const deleteTraces = (key: string) => {
  for (const name of LISTS)
    if (ConfigService.getAllListConfig(name).includes(key))
      ConfigService.deleteListConfig(key, name);
  if (ConfigService.getFromAllMapConfig(key, "shelfList").length)
    ConfigService.deleteFromAllMapConfig(key, "shelfList");
  for (const name of OBJECTS)
    if (key in ConfigService.getAllObjectConfig(name))
      ConfigService.deleteObjectConfig(key, name);
  collectionUtil.removeBooksFromAllCollections([key]);
};

const deleteFiles = async (key: string, format: string) => {
  const results = await Promise.allSettled([
    BookUtil.deleteBook(key, format),
    CoverUtil.deleteCover(key),
    BookUtil.deleteBook(`cache-${key}`, "zip"),
  ]);
  for (const result of results)
    if (result.status === "rejected")
      console.error("A file could not be deleted", result.reason);
};

/** The record goes first: nothing may point to a book that is gone. */
const deleteBook = async (key: string) => {
  const book = await DatabaseService.getRecord(key, "books");
  await DatabaseService.deleteRecord(key, "books");
  deleteTraces(key);
  await deleteFiles(key, (book?.format || "epub").toLowerCase());
  for (const table of ["bookmarks", "notes"])
    await DatabaseService.deleteRecordsByBookKey(key, table);
};

/** False when something could not be deleted; the others are gone. */
export const deleteForGood = async (keys: string[]): Promise<boolean> => {
  let isComplete = true;
  for (const key of withBooks(keys))
    try {
      if (collectionUtil.isCollection(key))
        collectionUtil.dissolveCollection(key);
      else await deleteBook(key);
    } catch (error) {
      console.error("A book could not be deleted", error);
      isComplete = false;
    }
  return isComplete;
};
