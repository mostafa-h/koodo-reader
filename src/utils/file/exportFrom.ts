import toast from "react-hot-toast";
import i18n from "../../i18n";
import type Note from "../../models/Note";
import {
  exportBooks,
  exportDictionaryHistory,
  exportHighlights,
  exportNotes,
  type ExportFormat,
} from "./export";
import DatabaseService from "../storage/databaseService";

export type ExportKind = "books" | "notes" | "highlights" | "words";

/** The files notes and highlights can be saved as. */
export const NOTE_FORMATS: [ExportFormat, string][] = [
  ["csv", "CSV"],
  ["md", "Markdown"],
  ["txt", "TXT"],
  ["html", "HTML"],
  ["pdf", "PDF"],
  ["json", "JSON"],
];
export const WORD_FORMATS: [ExportFormat, string][] = [
  ["csv", "CSV"],
  ["json", "JSON"],
];

/** Of these books, or of every book and of those that are gone. */
type Keys = string[] | "all";

const RECORDS = {
  notes: {
    table: "notes",
    isWanted: ({ notes }: Note) => !!notes && notes !== "annotation",
    save: exportNotes,
  },
  highlights: {
    table: "notes",
    isWanted: ({ notes }: Note) => !notes,
    save: exportHighlights,
  },
  words: {
    table: "words",
    isWanted: () => true,
    save: exportDictionaryHistory as unknown as typeof exportNotes,
  },
};

const saveExport = async (
  kind: ExportKind,
  keys: Keys,
  format: ExportFormat
) => {
  const books =
    keys === "all"
      ? await DatabaseService.getAllRecords("books")
      : await DatabaseService.getRecordsByKeys(keys, "books");
  if (kind === "books") return books.length ? exportBooks(books) : "nothing";
  const { table, isWanted, save } = RECORDS[kind];
  const records = (
    keys === "all"
      ? await DatabaseService.getAllRecords(table)
      : await DatabaseService.getRecordsByBookKeys(keys, table)
  ).filter(isWanted);
  return records.length ? save(records, books, format) : "nothing";
};

/** Saves something of the books to a file, and says how it went. */
export const exportFrom = async (
  kind: ExportKind,
  keys: Keys,
  format: ExportFormat = "csv"
): Promise<boolean> => {
  const id = "exporting";
  let result: string;
  try {
    result = await saveExport(kind, keys, format);
  } catch (error) {
    console.error("The export failed", error);
    result = "failed";
  }
  if (result === "success") toast.success(i18n.t("Export successful"), { id });
  else if (result === "failed") toast.error(i18n.t("Failed to export"), { id });
  else if (result === "nothing") toast(i18n.t("Nothing to export"), { id });
  return result === "success";
};
