import { toRecordDate, type RecordDate } from "./date";

const NOTE_TYPES = ["text", "markdown", "html"] as const;
export type NoteType = (typeof NOTE_TYPES)[number];

export const normalizeNoteType = (type: unknown): NoteType =>
  NOTE_TYPES.find((known) => known === type) ?? "text";

/** A highlight, with or without a note. */
export default interface Note {
  /** The time it was made, in milliseconds. */
  key: string;
  bookKey: string;
  date: RecordDate;
  chapter: string;
  chapterIndex: number;
  /** The marked text. */
  text: string;
  /** Its place, as JSON (engine/reader/legacy.ts). */
  cfi: string;
  range: string;
  /** What the user wrote; "" for a highlight. */
  notes: string;
  /** From 0 to 1. */
  percentage: string;
  color: any;
  tag: string[];
  type?: string;
}

export const createNote = (
  values: Omit<Note, "key" | "date" | "tag" | "type">
): Note => ({
  key: String(Date.now()),
  date: toRecordDate(),
  ...values,
  tag: [],
  type: "text",
});
