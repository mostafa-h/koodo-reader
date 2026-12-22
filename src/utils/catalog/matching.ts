/** Pure helpers for matching books by ISBN or by title and author. */

export const normalizeIsbn = (value?: string) =>
  (value || "").toUpperCase().replace(/[^0-9X]/g, "");

/** Converts an ISBN-10 to ISBN-13 so both forms compare equal. */
export const toIsbn13 = (value?: string) => {
  const isbn = normalizeIsbn(value);
  if (isbn.length === 13) return isbn;
  if (isbn.length !== 10) return "";
  const core = "978" + isbn.slice(0, 9);
  const sum = core
    .split("")
    .reduce((acc, digit, i) => acc + Number(digit) * (i % 2 ? 3 : 1), 0);
  return core + ((10 - (sum % 10)) % 10);
};

const ARTICLES = /^(the|a|an|le|la|les|el|los|las|der|die|das)\s+/;

/** Lower-case title without subtitle, punctuation or a leading article. */
export const normalizeTitle = (title?: string) =>
  (title || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[:(\[]/)[0]
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(ARTICLES, "");

/** Surnames from "First Last", "Last, First" and lists of authors. */
export const authorSurnames = (author?: string) =>
  (author || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s*(?:;|&|\band\b|\|)\s*/)
    .map((name) => {
      const part = name.includes(",") ? name.split(",")[0] : name.split(/\s+/).pop();
      return (part || "").replace(/[^\p{L}]/gu, "");
    })
    .filter((name) => name.length > 1);

export interface MatchableBook {
  title?: string;
  name?: string;
  author?: string;
  isbn?: string;
}

const titleOf = (book: MatchableBook) => book.title ?? book.name ?? "";

/** Same ISBN, or same normalized title with a shared author surname. */
export const isSameBook = (a: MatchableBook, b: MatchableBook) => {
  const isbnA = toIsbn13(a.isbn);
  const isbnB = toIsbn13(b.isbn);
  if (isbnA && isbnB) return isbnA === isbnB;
  const titleA = normalizeTitle(titleOf(a));
  if (!titleA || titleA !== normalizeTitle(titleOf(b))) return false;
  const surnamesA = authorSurnames(a.author);
  const surnamesB = authorSurnames(b.author);
  // Without an author on one side, a matching title is enough.
  if (!surnamesA.length || !surnamesB.length) return true;
  return surnamesA.some((name) => surnamesB.includes(name));
};

export const findMatches = <T extends MatchableBook>(
  target: MatchableBook,
  candidates: T[]
) => candidates.filter((candidate) => isSameBook(target, candidate));

export interface SearchableRecord {
  title: string;
  author: string;
  status: "want" | "read";
  linkedBookKey?: string;
}

/**
 * Wishlist and Read records for a library search. `readingStatus` is the
 * library's own filter ("", "reading", "unread" or "finished"). A record
 * whose e-book is already among the library results is left out.
 */
export const searchRecords = <T extends SearchableRecord>(
  records: T[],
  keyword: string,
  readingStatus = "",
  shownBookKeys: string[] = []
) => {
  const needle = keyword.trim().toLowerCase();
  const shown = new Set(shownBookKeys);
  return records.filter((record) => {
    if (record.linkedBookKey && shown.has(record.linkedBookKey)) return false;
    if (readingStatus === "reading") return false;
    if (readingStatus === "unread" && record.status !== "want") return false;
    if (readingStatus === "finished" && record.status !== "read") return false;
    return (
      (record.title || "").toLowerCase().includes(needle) ||
      (record.author || "").toLowerCase().includes(needle)
    );
  });
};
