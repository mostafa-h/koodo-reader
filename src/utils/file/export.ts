/** Books, notes, highlights and looked-up words as files for the user. */
import JSZip from "jszip";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import type Book from "../../models/Book";
import type DictHistory from "../../models/DictHistory";
import type Note from "../../models/Note";
import { normalizeNoteType } from "../../models/Note";
import { CommonTool, ConfigService, HighlightUtil } from "../core";
import BookUtil from "./bookUtil";
import { writeCsv } from "./csv";
import { canMakePdf, htmlToPdf } from "./htmlToPdf";
import { DOCUMENTS, groupByBook, toHtml } from "./notesDocument";
import { saveFile } from "./saveFile";

export type ExportFormat = "csv" | "json" | "md" | "txt" | "html" | "pdf";
type Result = "success" | "failed" | "cancel";

const highlightUtil = new HighlightUtil(ConfigService);

const getStamp = () => {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${now.getTime()}`;
};

const formatDate = (date?: Note["date"]) =>
  date
    ? [date.year, date.month, date.day]
        .map((part) => String(part).padStart(2, "0"))
        .join("-")
    : "";

/** Old versions kept a number for style and colour. */
const splitColor = (color: string | number) => {
  const value =
    typeof color === "string" && /^\d+$/.test(color) ? Number(color) : color;
  if (typeof value === "string" && !value.includes("-"))
    return { styleType: "background", color: value };
  return highlightUtil.getHighlightValue(value);
};

const bookFields = (book: Book | undefined) => ({
  bookName: book?.name ?? i18n.t("Unknown book"),
  bookAuthor: book?.author ?? i18n.t("Unknown author"),
  bookMd5: book?.md5 ?? "",
});

const byKey = (books: Book[]) => new Map(books.map((book) => [book.key, book]));

/** A note as it is exported: its own fields first, in their order. */
const noteRow = (note: Note, book: Book | undefined) => {
  const { styleType, color } = splitColor(note.color ?? "");
  return {
    ...note,
    date: formatDate(note.date),
    tag: (note.tag || []).join(","),
    color,
    type: normalizeNoteType(note.type),
    styleType,
    ...bookFields(book),
  };
};

/** Names that differ only in signs or capitals still get files of their own. */
const uniqueNames = () => {
  const used = new Set<string>();
  return (name: string, ending: string) => {
    let result = name + ending;
    for (let i = 2; used.has(result.toLowerCase()); i++)
      result = `${name} (${i})${ending}`;
    used.add(result.toLowerCase());
    return result;
  };
};

const safeName = (name: string) =>
  name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_");

type Row = ReturnType<typeof noteRow> & { exportType: string };

const textBlob = (text: string, type: string) =>
  new Blob([text], { type: `${type},charset=utf-8` });

const makeFile = async (
  heading: string,
  rows: Row[],
  format: ExportFormat
): Promise<Blob> => {
  switch (format) {
    case "csv":
      return textBlob(writeCsv(rows), "text/csv");
    case "json":
      return textBlob(JSON.stringify(rows, null, 2), "application/json");
    case "pdf":
      return htmlToPdf(toHtml(heading, rows));
    default:
      return textBlob(
        DOCUMENTS[format](heading, rows),
        CommonTool.getMimeType(format)!
      );
  }
};

const exportRows = async (
  kind: "Note" | "Highlight",
  rows: Row[],
  wanted: ExportFormat
): Promise<Result> => {
  try {
    const heading = `${kind}s`;
    const format = wanted === "pdf" && !canMakePdf() ? "html" : wanted;
    const name = `ebuck-readeer-${kind}-${getStamp()}`;
    const books = groupByBook(rows);
    if (books.size <= 1)
      return await saveFile(
        await makeFile(heading, rows, format),
        `${name}.${format}`
      );
    const zip = new JSZip();
    const nameFile = uniqueNames();
    zip.file(
      nameFile("all", `.${format}`),
      await makeFile(heading, rows, format)
    );
    for (const [book, entries] of books)
      zip.file(
        nameFile(safeName(book), `.${format}`),
        await makeFile(heading, entries, format)
      );
    return await saveFile(
      await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        mimeType: "application/zip",
      }),
      `${name}-${format.toUpperCase()}.zip`
    );
  } catch (error) {
    console.error("The export failed", error);
    return "failed";
  }
};

export const exportNotes = (
  notes: Note[],
  books: Book[],
  format: ExportFormat = "csv"
): Promise<Result> => {
  const known = byKey(books);
  const rows = notes.map((note) => ({
    ...noteRow(note, known.get(note.bookKey)),
    exportType: "note",
  }));
  return exportRows("Note", rows, format);
};

export const exportHighlights = (
  highlights: Note[],
  books: Book[],
  format: ExportFormat = "csv"
): Promise<Result> => {
  const known = byKey(books);
  const rows = highlights.map((highlight) => {
    const { notes, ...row } = noteRow(highlight, known.get(highlight.bookKey));
    return { ...row, exportType: "highlight" } as Row;
  });
  return exportRows("Highlight", rows, format);
};

export const exportDictionaryHistory = async (
  words: DictHistory[],
  books: Book[],
  format: "csv" | "json" = "csv"
): Promise<Result> => {
  try {
    const known = byKey(books);
    const rows = words.map((word) => ({
      ...word,
      date: formatDate(word.date),
      ...bookFields(known.get(word.bookKey)),
      exportType: "dictionaryHistory",
    }));
    return await saveFile(
      format === "csv"
        ? textBlob(writeCsv(rows), "text/csv")
        : textBlob(JSON.stringify(rows, null, 2), "application/json"),
      `ebuck-readeer-Dictionary-History-${getStamp()}.${format}`
    );
  } catch (error) {
    console.error("The export failed", error);
    return "failed";
  }
};

/** The file name for a book that is exported. */
export const getBookName = (book: Book): string => {
  const original =
    ConfigService.getReaderConfig("isExportOriginalName") === "yes" &&
    book.path?.split(/[/\\]/).pop();
  return original || `${book.name}.${book.format.toLowerCase()}`;
};

export const exportBooks = async (books: Book[]): Promise<Result> => {
  try {
    const zip = new JSZip();
    const nameFile = uniqueNames();
    let count = 0;
    for (const book of books) {
      const data = await BookUtil.fetchBook(book.key, book.format);
      if (!data) continue;
      count++;
      // A slash would make a folder.
      const name = getBookName(book).replace(/[/\\]/g, "_");
      const dot = name.lastIndexOf(".");
      const at = dot > 0 ? dot : name.length;
      zip.file(nameFile(name.slice(0, at), name.slice(at)), data);
    }
    if (!count) throw new Error("None of the books has a file");
    return await saveFile(
      await zip.generateAsync({ type: "blob", mimeType: "application/zip" }),
      `ebuck-readeer-Book-${getStamp()}.zip`
    );
  } catch (error) {
    console.error("The export failed", error);
    toast.error(i18n.t("Failed to export"), { id: "exporting" });
    return "failed";
  }
};
