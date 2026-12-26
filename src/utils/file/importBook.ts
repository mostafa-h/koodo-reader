/** Adds a book file to the library. */
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { readImportRecord } from "../../engine/importRecord";
import type Book from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../core";
import { getFileNameWithoutExtension } from "../format";
import DatabaseService from "../storage/databaseService";
import { vexPromptAsync } from "../ui/dialogs";
import BookUtil from "./bookUtil";
import CoverUtil from "./coverUtil";
import { fileEnding } from "./formats";
import { calculateFileMD5 } from "./md5";

const shorten = (name: string) => {
  const signs = [...name];
  return signs.length > 50 ? signs.slice(0, 50).join("") + "…" : name;
};

const askPassword = async (isIncorrect: boolean) =>
  (await vexPromptAsync(
    i18n.t(
      isIncorrect
        ? "Incorrect password, please try again"
        : "This PDF needs a password"
    )
  )) || null;

/** The file, the cover and then the record: a record always has its file. */
const store = async (book: Book, ending: string, data: ArrayBuffer) => {
  await BookUtil.addBook(book.key, ending, data);
  try {
    await CoverUtil.addCover(book);
  } catch (error) {
    // The book is worth keeping without it.
    console.error("The cover could not be stored", error);
  }
  try {
    await DatabaseService.saveRecord(book, "books");
  } catch (error) {
    await BookUtil.deleteBook(book.key, ending);
    await CoverUtil.deleteCover(book.key);
    throw error;
  }
};

/** Whether the book was added. */
const addFile = async (file: File): Promise<boolean> => {
  const title = getFileNameWithoutExtension(file.name);
  try {
    const md5 = await calculateFileMD5(file);
    const known = await BookUtil.getBookByMd5(md5);
    if (known) {
      const isDeleted = ConfigService.getAllListConfig("deletedBooks").includes(
        known.key
      );
      toast.error(
        i18n.t(isDeleted ? "Duplicate book in trash bin" : "Duplicate book")
      );
      return false;
    }
    const ending = fileEnding(file.name).slice(1);
    const { book } = await readImportRecord({
      fileTitle: title,
      extension: ending,
      md5,
      size: file.size,
      path: file.path || file.name,
      data: await file.arrayBuffer(),
      askPassword,
    });
    // Two books that are made in the same millisecond can get the same key.
    while (await DatabaseService.getRecord(book.key, "books"))
      book.key = String(Number(book.key) + 1);
    const name = shorten(book.name);
    toast.loading(`${i18n.t("Importing")}: ${name}`, { id: "add-book" });
    // Read again: the engine may have used up its copy.
    await store(book, ending, await file.arrayBuffer());

    ConfigService.setListConfig(book.key, "recentBooks");
    const { sidebar, handleReadingBook, handleFetchBooks } =
      useAppStore.getState();
    if (sidebar.mode === "shelf" && sidebar.shelfTitle)
      ConfigService.setMapConfig(sidebar.shelfTitle, book.key, "shelfList");
    handleReadingBook(book);
    await handleFetchBooks();
    toast.success(`${i18n.t("Addition successful")}: ${name}`, {
      id: "add-book",
    });
    return true;
  } catch (error) {
    console.error("A book could not be imported", error);
    toast.dismiss("add-book");
    toast.error(`${i18n.t("Import failed")}: ${shorten(title)}`);
    return false;
  }
};

let queue: Promise<unknown> = Promise.resolve();

/** One after another, wherever the files come from. */
export const importBook = (file: File): Promise<boolean> => {
  const result = queue.then(() => addFile(file));
  queue = result;
  return result;
};
