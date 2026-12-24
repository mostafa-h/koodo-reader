import { useEffect, useRef, useState } from "react";
import type Book from "../../../models/Book";
import { useAppStore } from "../../../store/useAppStore";
import DatabaseService from "../../../utils/storage/databaseService";

const isSame = (a: any, b: any) => {
  const keys = Object.keys({ ...a, ...b });
  return keys.every((key) => a[key] === b[key]);
};

/**
 * The full records of the books that are drawn; null for a book that has
 * none. `source` is the store's list: when it is loaded again, so are they.
 */
export const useRecords = (keys: string[], source: unknown) => {
  const [records, setRecords] = useState(() => new Map<string, Book | null>());
  const asked = useRef(new Set<string>());
  const refreshBookKey = useAppStore((s) => s.manager.refreshBookKey);
  const handleRefreshBookCover = useAppStore((s) => s.handleRefreshBookCover);

  /** `isChanged` gives the tile a new record even if nothing else differs. */
  const load = async (wanted: string[], isChanged = false) => {
    wanted.forEach((key) => asked.current.add(key));
    let books: Book[];
    try {
      books = await DatabaseService.getRecordsByKeys(wanted, "books");
    } catch (error) {
      console.error("Books could not be read", error);
      wanted.forEach((key) => asked.current.delete(key));
      return;
    }
    const found = new Map(books.map((book) => [book.key, book]));
    setRecords((before) => {
      const after = new Map(before);
      for (const key of wanted) {
        const book = found.get(key) || null;
        const old = before.get(key);
        if (isChanged || !old || !book || !isSame(old, book))
          after.set(key, isChanged && book ? { ...book } : book);
      }
      return after;
    });
  };

  const isFirst = useRef(true);
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    // Others are read again when they are drawn.
    asked.current = new Set(keys);
    load(keys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  useEffect(() => {
    const missing = keys.filter((key) => !asked.current.has(key));
    if (missing.length) load(missing);
  });

  useEffect(() => {
    if (!refreshBookKey) return;
    load([refreshBookKey], true);
    handleRefreshBookCover("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshBookKey]);

  return records;
};
