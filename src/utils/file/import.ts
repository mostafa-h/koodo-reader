/** Notes, highlights and looked-up words from files made by an export. */
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { toRecordDate, type RecordDate } from "../../models/date";
import { normalizeNoteType } from "../../models/Note";
import DatabaseService from "../storage/databaseService";
import { vexComfirmAsync } from "../ui/dialogs";
import { escapeHtml } from "../ui/sanitize";
import { readCsv } from "./csv";
import { pickFiles } from "./pickFiles";

type Row = Record<string, any>;
type Kind = "note" | "highlight" | "dictionaryHistory";
const KINDS: Kind[] = ["note", "highlight", "dictionaryHistory"];
const DEFAULT_COLOR = "background-#FEF3CD";

/** What a row is, or null when it can't be told. */
const kindOf = (row: Row): Kind | null => {
  if (KINDS.includes(row.exportType)) return row.exportType;
  if (row.word) return "dictionaryHistory";
  if (row.notes) return "note";
  return row.text ? "highlight" : null;
};

const toText = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

const toDate = (value: any): RecordDate => {
  const parts =
    typeof value === "string"
      ? /^\s*(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value)?.slice(1)
      : [value?.year, value?.month, value?.day];
  const [year, month, day] = (parts || []).map(Number);
  const isDate =
    year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= 31;
  return isDate ? { year, month, day } : toRecordDate();
};

const toTags = (value: unknown): string[] =>
  (Array.isArray(value) ? value : toText(value).split(","))
    .map((tag) => toText(tag).trim())
    .filter(Boolean);

const toColor = ({ styleType, color }: Row): string => {
  const text = toText(color);
  if (styleType && text) return `${styleType}-${text}`;
  return text.includes("-") ? text : DEFAULT_COLOR;
};

/** Only the record's own fields, as they are stored. */
export const toRecord = (row: Row, kind: Kind, bookKey: string) => {
  const common = {
    key: toText(row.key),
    bookKey,
    date: toDate(row.date),
  };
  if (kind === "dictionaryHistory")
    return {
      ...common,
      word: toText(row.word),
      chapter: toText(row.chapter),
      sentence: toText(row.sentence),
    };
  return {
    ...common,
    chapter: toText(row.chapter),
    chapterIndex: Number(row.chapterIndex) || 0,
    text: toText(row.text),
    cfi: toText(row.cfi),
    range: toText(row.range),
    notes: kind === "note" ? toText(row.notes) : "",
    percentage: toText(row.percentage) || "0",
    color: toColor(row),
    tag: toTags(row.tag),
    type: normalizeNoteType(row.type),
  };
};

/** Null when any row can't be used. */
export const readRows = (name: string, text: string): Row[] | null => {
  let rows: unknown;
  try {
    if (/\.json$/i.test(name)) rows = JSON.parse(text.replace(/^\ufeff/, ""));
    else if (/\.csv$/i.test(name)) rows = readCsv(text);
  } catch {
    return null;
  }
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows.every(
    (row) =>
      row && typeof row === "object" && toText(row.key).trim() && kindOf(row)
  )
    ? rows
    : null;
};

type Outcome =
  | "cancel"
  | "failed"
  | { result: "success"; imported: number; skipped: number };

export const importNotesData = async (): Promise<Outcome> => {
  const files = await pickFiles(".csv,.json", true);
  if (!files.length) return "cancel";
  try {
    const rows: Row[] = [];
    for (const file of files) {
      const found = readRows(file.name, await file.text());
      if (!found) {
        toast.error(i18n.t("Invalid data"));
        return "failed";
      }
      rows.push(...found);
    }

    const books = await DatabaseService.getAllRecords("books");
    const keys = new Set(books.map((book) => book.key));
    const byMd5 = new Map(books.map((book) => [book.md5, book.key]));
    const missing = new Set<string>();
    const notes: any[] = [];
    const words: any[] = [];
    for (const row of rows) {
      const wanted = toText(row.bookKey);
      const bookKey = keys.has(wanted)
        ? wanted
        : row.bookMd5 && byMd5.get(row.bookMd5);
      if (!bookKey) {
        missing.add(toText(row.bookName) || i18n.t("Unknown book"));
        continue;
      }
      const kind = kindOf(row)!;
      const list = kind === "dictionaryHistory" ? words : notes;
      list.push(toRecord(row, kind, bookKey));
    }
    if (missing.size) {
      await vexComfirmAsync(
        i18n.t(
          "The book {{name}} is not found in the library, please import the original book before importing",
          { name: escapeHtml([...missing].join(", ")) }
        )
      );
      return "failed";
    }

    const imported =
      (await DatabaseService.addNewRecords(notes, "notes")) +
      (await DatabaseService.addNewRecords(words, "words"));
    return { result: "success", imported, skipped: rows.length - imported };
  } catch (error) {
    console.error("The import failed", error);
    toast.error(i18n.t("Failed to import"));
    return "failed";
  }
};
