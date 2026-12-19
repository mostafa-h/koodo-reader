import { httpFetch } from "../opds/httpFetch";
import { normalizeIsbn } from "./matching";

/** A search result from Open Library (https://openlibrary.org/developers/api). */
export interface OpenLibraryResult {
  sourceId: string;
  title: string;
  author: string;
  year?: string;
  isbn?: string;
  publisher?: string;
  pages?: number;
  cover?: string;
  subjects?: string[];
}

const FIELDS = [
  "key",
  "title",
  "author_name",
  "first_publish_year",
  "isbn",
  "cover_i",
  "number_of_pages_median",
  "publisher",
  "subject",
].join(",");

export const openLibraryCover = (coverId?: number, size: "S" | "M" | "L" = "M") =>
  coverId ? `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg` : undefined;

export const mapOpenLibraryDoc = (doc: any): OpenLibraryResult => {
  const isbns: string[] = Array.isArray(doc.isbn) ? doc.isbn.map(normalizeIsbn) : [];
  return {
    sourceId: String(doc.key || ""),
    title: String(doc.title || ""),
    author: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 3).join(", ") : "",
    year: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
    isbn: isbns.find((isbn) => isbn.length === 13) || isbns[0] || undefined,
    publisher: Array.isArray(doc.publisher) ? doc.publisher[0] : undefined,
    pages: doc.number_of_pages_median || undefined,
    cover: openLibraryCover(doc.cover_i),
    subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 6) : undefined,
  };
};

export const searchOpenLibrary = async (
  query: string,
  limit = 20
): Promise<OpenLibraryResult[]> => {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const isbn = normalizeIsbn(trimmed);
  const param =
    (isbn.length === 10 || isbn.length === 13) && /^[\d\s-xX]+$/.test(trimmed)
      ? `q=${encodeURIComponent("isbn:" + isbn)}`
      : `q=${encodeURIComponent(trimmed)}`;
  const response = await httpFetch(
    `https://openlibrary.org/search.json?${param}&limit=${limit}&fields=${FIELDS}`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error(`Open Library: ${response.status}`);
  const data = await response.json();
  return (Array.isArray(data.docs) ? data.docs : [])
    .map(mapOpenLibraryDoc)
    .filter((result: OpenLibraryResult) => result.title);
};
