import { useEffect, useMemo, useState } from "react";
import type Book from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService, ReadingTimeUtil } from "../../utils/core";
import { filterNonCollectionKeys } from "../../utils/reader/bookDrag";
import DatabaseService from "../../utils/storage/databaseService";

export interface ReadBook {
  book: Book;
  seconds: number;
}

/** The books of the library, without shelves' collections; null until read. */
const useLibrary = (): Book[] | null => {
  const entries = useAppStore((s) => s.manager.books);
  const [library, setLibrary] = useState<Book[] | null>(null);
  useEffect(() => {
    if (!entries) return;
    let isGone = false;
    const keys = filterNonCollectionKeys(entries.map((entry) => entry.key));
    DatabaseService.getRecordsByKeys(keys, "books")
      .catch((error) => {
        console.error("The books could not be read", error);
        return [] as Book[];
      })
      .then((books) => isGone || setLibrary(books));
    return () => {
      isGone = true;
    };
  }, [entries]);
  return library;
};

/** Everything the page counts, or null while the books are being read. */
export const useStats = () => {
  const library = useLibrary();
  return useMemo(() => {
    if (!library) return null;
    const times = new ReadingTimeUtil(ConfigService, {
      registerUnloadHandler: () => () => {},
    });
    const daily = times.getDailyTotals();
    const daysRead = Object.keys(daily)
      .filter((day) => daily[day] > 0)
      .sort();
    const total = daysRead.reduce((sum, day) => sum + daily[day], 0);
    const places = ConfigService.getAllObjectConfig("recordLocation") || {};
    const totals = times.getBookTotals();
    const readBooks: ReadBook[] = library
      .map((book) => ({ book, seconds: totals[book.key] || 0 }))
      .filter(({ seconds }) => seconds > 0);
    return {
      times,
      daily,
      /** The first day with reading, or undefined. */
      firstDay: daysRead[0] as string | undefined,
      booksRead: library.filter((book) => places[book.key]).length,
      total,
      streak: times.getLongestStreak(daily),
      average: daysRead.length ? Math.round(total / daysRead.length) : 0,
      readBooks,
    };
  }, [library]);
};
