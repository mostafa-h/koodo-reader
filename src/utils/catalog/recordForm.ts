import type { CatalogBook } from "./catalogStore";
import { normalizeIsbn } from "./matching";

/** The editable details of a Wishlist or Read entry, as typed. */
export interface RecordForm {
  title: string;
  author: string;
  year: string;
  publisher: string;
  pages: string;
  isbn: string;
  cover: string;
}

export const recordToForm = (record: Partial<CatalogBook>): RecordForm => ({
  title: record.title || "",
  author: record.author || "",
  year: record.year || "",
  publisher: record.publisher || "",
  pages: record.pages ? String(record.pages) : "",
  isbn: record.isbn || "",
  cover: record.cover || "",
});

/** What to store. An emptied field is removed from the record. */
export const recordPatch = (form: RecordForm): Partial<CatalogBook> => {
  const pages = parseInt(form.pages.replace(/\D/g, ""), 10);
  return {
    title: form.title.trim(),
    author: form.author.trim(),
    year: form.year.trim() || undefined,
    publisher: form.publisher.trim() || undefined,
    pages: pages > 0 ? pages : undefined,
    isbn: normalizeIsbn(form.isbn) || undefined,
    cover: form.cover || undefined,
  };
};
