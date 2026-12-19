import type { CatalogDraft, CatalogStatus, CopyKind } from "./catalogStore";
import { normalizeIsbn } from "./matching";

/** RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF, BOM. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
};

/** Goodreads writes ISBNs as ="0123456789" to keep leading zeros. */
const cleanCell = (value?: string) =>
  (value || "").replace(/^="?|"$/g, "").trim();

const pick = (record: Record<string, string>, ...names: string[]) => {
  for (const name of names) {
    const value = cleanCell(record[name]);
    if (value) return value;
  }
  return "";
};

const toDate = (value: string) => {
  const match = value.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!match) return undefined;
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
};

const statusFromShelf = (shelf: string, fallback: CatalogStatus): CatalogStatus => {
  const value = shelf.toLowerCase();
  if (value === "read") return "read";
  if (value === "to-read" || value === "currently-reading") return "want";
  return fallback;
};

const copyFromBinding = (binding: string): CopyKind => {
  const value = binding.toLowerCase();
  if (/audio|audible/.test(value)) return "audio";
  if (/kindle|ebook|e-book|digital|nook|kobo/.test(value)) return "ebook";
  return "print";
};

export interface CsvImportResult {
  drafts: CatalogDraft[];
  /** Rows without a title. */
  skipped: number;
}

/**
 * Maps CSV rows to catalog drafts. Understands Goodreads and StoryGraph
 * exports and any CSV with Title / Author / ISBN columns.
 */
export const csvToDrafts = (
  text: string,
  fallbackStatus: CatalogStatus
): CsvImportResult => {
  const [header, ...rows] = parseCsv(text);
  if (!header) return { drafts: [], skipped: 0 };
  const names = header.map((cell) => cell.trim().toLowerCase());
  let skipped = 0;
  const drafts: CatalogDraft[] = [];
  for (const row of rows) {
    const record: Record<string, string> = {};
    names.forEach((name, i) => (record[name] = row[i] ?? ""));
    const title = pick(record, "title", "book title", "name");
    if (!title) {
      skipped++;
      continue;
    }
    const shelf = pick(record, "exclusive shelf", "read status", "status");
    const status = statusFromShelf(shelf, fallbackStatus);
    const rating = Math.round(parseFloat(pick(record, "my rating", "star rating", "rating")));
    const owned = parseInt(pick(record, "owned copies"), 10);
    const binding = pick(record, "binding", "format");
    const copies: CopyKind[] =
      owned > 0 || /owned/i.test(pick(record, "bookshelves", "owned?"))
        ? [copyFromBinding(binding)]
        : [];
    const isbn = normalizeIsbn(pick(record, "isbn13", "isbn/uid", "isbn"));
    const pages = parseInt(pick(record, "number of pages", "pages"), 10);
    drafts.push({
      title,
      author: pick(record, "author", "authors", "author l-f"),
      isbn: isbn || undefined,
      year:
        pick(record, "original publication year", "year published", "year") ||
        undefined,
      publisher: pick(record, "publisher") || undefined,
      pages: pages > 0 ? pages : undefined,
      status,
      copies,
      rating: rating >= 1 && rating <= 5 ? rating : undefined,
      dateRead:
        status === "read"
          ? toDate(pick(record, "date read", "last date read", "read date"))
          : undefined,
      notes: pick(record, "my review", "review") || undefined,
      source: "csv",
      sourceId: pick(record, "book id") || undefined,
    });
  }
  return { drafts, skipped };
};
