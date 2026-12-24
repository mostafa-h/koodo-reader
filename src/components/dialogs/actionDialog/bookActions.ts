/** What the menu of a book or collection changes and saves. */
import toast from "react-hot-toast";
import i18n from "../../../i18n";
import type Book from "../../../models/Book";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import BookUtil from "../../../utils/file/bookUtil";
import CoverUtil from "../../../utils/file/coverUtil";
import { typeEnding } from "../../../utils/file/dataUrl";
import { getBookName } from "../../../utils/file/export";
import { saveFile } from "../../../utils/file/saveFile";
import DatabaseService from "../../../utils/storage/databaseService";

const collectionUtil = new CollectionUtil(ConfigService);

const booksIn = (key: string): string[] =>
  collectionUtil.getCollection(key)?.books ?? [];

const showBooks = () => useAppStore.getState().handleFetchBooks();

export const addToList = (key: string, name: string) => {
  ConfigService.setListConfig(key, name);
  toast.success(i18n.t("Addition successful"));
  showBooks();
};

/** A collection takes its books along. */
export const removeFromList = (key: string, name: string) => {
  const list = ConfigService.getAllListConfig(name);
  [key, ...booksIn(key)]
    .filter((item) => list.includes(item))
    .forEach((item) => ConfigService.deleteListConfig(item, name));
  toast.success(i18n.t("Cancellation successful"));
  showBooks();
};

/** Finished or unread; for a collection, each of its books. */
export const markAs = (key: string, isFinished: boolean) => {
  const PLACES = "recordLocation";
  const keys = collectionUtil.isCollection(key) ? booksIn(key) : [key];
  for (const book of keys)
    if (isFinished) {
      const place = ConfigService.getObjectConfig(book, PLACES, {});
      ConfigService.setObjectConfig(
        book,
        { ...place, percentage: "1" },
        PLACES
      );
    } else ConfigService.deleteObjectConfig(book, PLACES);
  useAppStore.getState().handleRefreshBookCover(key);
  toast.success(i18n.t("Modification successful"));
  showBooks();
};

export const restoreFromTrash = (key: string) => {
  ConfigService.deleteListConfig(key, "deletedBooks");
  toast.success(i18n.t("Restore successful"));
  showBooks();
};

/** Saves what `make` gives, and says how it went. */
const save = async (make: () => Promise<[content: Blob, name: string] | null>) => {
  const id = "exporting";
  try {
    const file = await make();
    if (!file) toast(i18n.t("Nothing to export"), { id });
    else if ((await saveFile(...file)) === "success")
      toast.success(i18n.t("Export successful"), { id });
  } catch (error) {
    console.error("The export failed", error);
    toast.error(i18n.t("Failed to export"), { id });
  }
};

export const exportBook = (key: string) =>
  save(async () => {
    const book: Book = await DatabaseService.getRecord(key, "books");
    const data = await BookUtil.fetchBook(key, book.format);
    if (!data) throw new Error("The book has no file");
    return [new Blob([data]), getBookName(book)];
  });

export const exportCover = (key: string) =>
  save(async () => {
    const book: Book = await DatabaseService.getRecord(key, "books");
    if (!(await CoverUtil.isCoverExist(book))) return null;
    const url = await CoverUtil.getCover(book);
    const cover = await (await fetch(url)).blob();
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    const ending = typeEnding(cover.type).replace("jpeg", "jpg") || "jpg";
    return [cover, `${book.name}.${ending}`];
  });

export const deleteCache = async (key: string) => {
  await BookUtil.deleteBook(`cache-${key}`, "zip");
  toast.success(i18n.t("Deletion successful"));
};
