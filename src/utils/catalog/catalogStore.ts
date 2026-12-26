import { useEffect, useState } from "react";
import { ConfigService } from "../core";

/**
 * Books the user tracks without needing a file in the library: a wishlist
 * and a log of books they have read. A record can say which copies the
 * user owns (print, an e-book elsewhere, audiobook) and can be linked to
 * an e-book file that is in this library.
 */
export type CatalogStatus = "want" | "read";
export type CopyKind = "print" | "ebook" | "audio";
export type CatalogSource = "openlibrary" | "csv" | "manual" | "discover";

export interface CatalogBook {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  year?: string;
  publisher?: string;
  pages?: number;
  /**
   * Cover image URL (e.g. Open Library); keptCovers.ts has a copy of the
   * picture. A cover is generated when empty.
   */
  cover?: string;
  subjects?: string[];
  status: CatalogStatus;
  /** Copies owned outside this app. "ebook" means an e-book elsewhere. */
  copies: CopyKind[];
  /** Where the copy is, who borrowed it, etc. */
  copyNote?: string;
  /** Key of an e-book file in this library. */
  linkedBookKey?: string;
  /** 1–5. */
  rating?: number;
  /** YYYY-MM-DD. */
  dateRead?: string;
  notes?: string;
  source: CatalogSource;
  sourceId?: string;
  addedAt: number;
}

export const CATALOG_OBJECT_KEY = "catalogBooks";
export const CATALOG_LIST_KEY = "catalogBookList";
/** Config keys to include in backups and sync. */
export const CATALOG_CONFIG_KEYS = [CATALOG_OBJECT_KEY, CATALOG_LIST_KEY];

export const CATALOG_CHANGE_EVENT = "ebuck-catalog-change";
const notify = () => window.dispatchEvent(new Event(CATALOG_CHANGE_EVENT));

export const listCatalogBooks = (): CatalogBook[] => {
  const map: Record<string, CatalogBook> =
    ConfigService.getAllObjectConfig(CATALOG_OBJECT_KEY) || {};
  const ids: string[] = ConfigService.getAllListConfig(CATALOG_LIST_KEY) || [];
  return ids.map((id) => map[id]).filter(Boolean).map(withDefaults);
};

const withDefaults = (book: CatalogBook): CatalogBook => ({
  ...book,
  copies: Array.isArray(book.copies) ? book.copies : [],
  status: book.status === "read" ? "read" : "want",
});

export const getCatalogBook = (id: string): CatalogBook | undefined =>
  listCatalogBooks().find((book) => book.id === id);

let lastId = 0;
export const newCatalogId = () => {
  // Monotonic even when several records are created in the same millisecond.
  const now = Date.now();
  lastId = now > lastId ? now : lastId + 1;
  return "cat-" + lastId.toString(36);
};

export type CatalogDraft = Omit<CatalogBook, "id" | "addedAt"> &
  Partial<Pick<CatalogBook, "id" | "addedAt">>;

export const saveCatalogBook = (draft: CatalogDraft, silent = false) => {
  const book: CatalogBook = withDefaults({
    ...draft,
    id: draft.id || newCatalogId(),
    addedAt: draft.addedAt || Date.now(),
  } as CatalogBook);
  const isNew = !(ConfigService.getAllListConfig(CATALOG_LIST_KEY) || []).includes(
    book.id
  );
  ConfigService.setObjectConfig(book.id, book, CATALOG_OBJECT_KEY);
  if (isNew) ConfigService.setListConfig(book.id, CATALOG_LIST_KEY);
  if (!silent) notify();
  return book;
};

export const updateCatalogBook = (id: string, patch: Partial<CatalogBook>) => {
  const current = getCatalogBook(id);
  if (!current) return undefined;
  return saveCatalogBook({ ...current, ...patch, id });
};

export const removeCatalogBook = (id: string) => {
  ConfigService.deleteObjectConfig(id, CATALOG_OBJECT_KEY);
  ConfigService.deleteListConfig(id, CATALOG_LIST_KEY);
  notify();
};

/** Saves many records with one change notification (CSV import). */
export const saveCatalogBooks = (drafts: CatalogDraft[]) => {
  const saved = drafts.map((draft) => saveCatalogBook(draft, true));
  notify();
  return saved;
};

export const useCatalogBooks = () => {
  const [books, setBooks] = useState<CatalogBook[]>(() => listCatalogBooks());
  useEffect(() => {
    const refresh = () => setBooks(listCatalogBooks());
    window.addEventListener(CATALOG_CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CATALOG_CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return books;
};
