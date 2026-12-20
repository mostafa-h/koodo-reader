/**
 * Chooses the engine that reads an imported book's details: the open engine
 * (./metadata.ts) for the formats it knows, Koodo's closed engine for the
 * rest, and the closed engine again when the open one fails.
 */
import type Book from "../models/Book";
import { createBookRecord, isEngineFormat, type AskPassword } from "./metadata";
import { PdfPasswordError } from "./pdf";

export interface ImportRecordParams {
  fileTitle: string;
  extension: string;
  md5: string;
  size: number;
  path: string;
  data: ArrayBuffer;
  askPassword?: AskPassword;
  /** False when the user chose the old engine in Settings. */
  useOpenEngine: boolean;
  /** Reads the book with Koodo's closed engine. */
  readWithOldEngine: () => Promise<Book>;
}

export interface ImportRecordResult {
  book: Book;
  engine: "open" | "old";
}

export const readImportRecord = async (
  params: ImportRecordParams
): Promise<ImportRecordResult> => {
  if (params.useOpenEngine && isEngineFormat(params.extension)) {
    try {
      const book = await createBookRecord(params);
      return { book, engine: "open" };
    } catch (error) {
      // The user gave no password, or a wrong one: asking again through the
      // old engine would only repeat the question.
      if (error instanceof PdfPasswordError) throw error;
      console.warn(
        "The open engine could not read the book; using the old one.",
        error
      );
    }
  }
  return { book: await params.readWithOldEngine(), engine: "old" };
};
