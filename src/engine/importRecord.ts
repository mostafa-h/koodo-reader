/**
 * Reads an imported book's details with the open engine (./metadata.ts).
 * Formats it doesn't know are refused before any file is stored.
 */
import type Book from "../models/Book";
import { createBookRecord, isEngineFormat, type AskPassword } from "./metadata";

export interface ImportRecordParams {
  fileTitle: string;
  extension: string;
  md5: string;
  size: number;
  path: string;
  data: ArrayBuffer;
  askPassword?: AskPassword;
}

export interface ImportRecordResult {
  book: Book;
}

export class UnsupportedFormatError extends Error {
  constructor(extension: string) {
    super(`File type not supported: ${extension}`);
    this.name = "UnsupportedFormatError";
  }
}

export const readImportRecord = async (
  params: ImportRecordParams
): Promise<ImportRecordResult> => {
  if (!isEngineFormat(params.extension)) {
    throw new UnsupportedFormatError(params.extension);
  }
  return { book: await createBookRecord(params) };
};
