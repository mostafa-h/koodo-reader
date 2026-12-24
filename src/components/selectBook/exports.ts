import toast from "react-hot-toast";
import i18n from "../../i18n";
import type Note from "../../models/Note";
import {
  exportBooks,
  exportDictionaryHistory,
  exportHighlights,
  exportNotes,
  type ExportFormat,
} from "../../utils/file/export";
import DatabaseService from "../../utils/storage/databaseService";

export type ExportKind = "books" | "notes" | "highlights" | "words";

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
  keys: string[],
  format: ExportFormat
) => {
  const books = await DatabaseService.getRecordsByKeys(keys, "books");
  if (kind === "books") return books.length ? exportBooks(books) : "nothing";
  const { table, isWanted, save } = RECORDS[kind];
  const records = (
    await DatabaseService.getRecordsByBookKeys(keys, table)
  ).filter(isWanted);
  return records.length ? save(records, books, format) : "nothing";
};

/** Saves something of the chosen books to a file, and says how it went. */
export const exportFrom = async (
  kind: ExportKind,
  keys: string[],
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
