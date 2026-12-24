import { toRecordDate, type RecordDate } from "./date";

export type NoteType = "text" | "markdown" | "html";

export const normalizeNoteType = (type?: string | null): NoteType =>
  type === "markdown" || type === "html" ? type : "text";

/**
 * A note, a highlight (`notes` is "") or a drawing mark (`notes` is
 * "annotation").
 */
export default class Note {
  key: string = String(Date.now());
  bookKey: string;
  date: RecordDate = toRecordDate();
  chapter: string;
  chapterIndex: number;
  text: string;
  cfi: string;
  range: string;
  notes: string;
  percentage: string;
  /** "<style>-<colour>"; a number in old records. */
  color: string;
  tag: string[];
  type: NoteType;

  constructor(
    bookKey: string,
    chapter: string,
    chapterIndex: number,
    text: string,
    cfi: string,
    range: string,
    notes: string,
    percentage: string,
    color: string,
    tag: string[],
    type?: NoteType
  ) {
    this.bookKey = bookKey;
    this.chapter = chapter;
    this.chapterIndex = chapterIndex;
    this.text = text;
    this.cfi = cfi;
    this.range = range;
    this.notes = notes || "";
    this.percentage = percentage;
    this.color = color;
    this.tag = tag;
    this.type = normalizeNoteType(type);
  }
}
