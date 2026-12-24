/** What the details of a book are made of. */
import type Book from "../../../models/Book";
import type Note from "../../../models/Note";
import { ConfigService, ReadingTimeUtil } from "../../../utils/core";
import { formatDateToDay, formatTimestamp } from "../../../utils/format";
import DatabaseService from "../../../utils/storage/databaseService";

const MB = 1024 * 1024;

export const formatSize = (size: number): string =>
  size > MB
    ? `${(size / MB).toFixed(2)} MB`
    : size > 0
      ? `${Math.max(1, Math.round(size / 1024))} KB`
      : "";

export interface Fact {
  label: string;
  value: string;
  isWide?: boolean;
  canCopy?: boolean;
}

/** Only what is known. */
export const getFacts = (book: Book): Fact[] =>
  [
    { label: "Format", value: book.format },
    { label: "File size", value: formatSize(Number(book.size)) },
    { label: "Publisher", value: book.publisher },
    { label: "Published date", value: formatDateToDay(book.published) },
    { label: "Language", value: book.language },
    { label: "Added on", value: formatTimestamp(Number(book.key)) },
    { label: "Modified date", value: formatDateToDay(book.modified) },
    { label: "Rights", value: book.rights },
    {
      label: "Identifier",
      value: book.identifier,
      isWide: true,
      canCopy: true,
    },
    { label: "ISBN", value: book.isbn, isWide: true, canCopy: true },
    { label: "Subject", value: book.subject, isWide: true },
    { label: "Layout", value: book.layout, isWide: true },
  ].filter(({ value }) => !!value);

/** "–" under a minute. */
export const getTimeRead = (key: string): string => {
  const totals = new ReadingTimeUtil(ConfigService, {
    registerUnloadHandler: () => () => {},
  }).getBookTotals();
  const seconds = totals[key] || 0;
  return seconds < 60 ? "–" : ReadingTimeUtil.formatDuration(seconds);
};

export const countNotes = async (
  key: string
): Promise<{ notes: number; highlights: number }> => {
  const all: Note[] = await DatabaseService.getRecordsByBookKey(key, "notes");
  const notes = all.filter(({ notes }) => !!notes).length;
  return { notes, highlights: all.length - notes };
};
