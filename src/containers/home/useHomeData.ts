import { useEffect, useMemo, useState } from "react";
import {
  CollectionUtil,
  ConfigService,
  ReadingTimeUtil,
} from "../../assets/lib/kookit-extra-browser.min";
import BookModel from "../../models/Book";
import CoverUtil from "../../utils/file/coverUtil";
import { getBookRecordLocation } from "../../utils/reader/bookConfigCache";
import DatabaseService from "../../utils/storage/databaseService";

const collectionUtil = new CollectionUtil(ConfigService);

/** Reading progress 0..1 from the saved reading position. */
export const getProgress = (key: string): number => {
  const record = getBookRecordLocation(key);
  const p = record && record.percentage ? parseFloat(record.percentage) : 0;
  return isNaN(p) ? 0 : Math.min(1, Math.max(0, p));
};

export const dayKey = (d: Date): string => ReadingTimeUtil.dateToKey(d);

/** Current run of consecutive reading days, ending today or yesterday. */
const currentStreak = (daily: Record<string, number>) => {
  const d = new Date();
  if (!daily[dayKey(d)]) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (daily[dayKey(d)] > 0) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
};

export interface HomeShelf {
  name: string;
  keys: string[];
}

/**
 * Everything Home shows, worked out from book keys: the store holds only the
 * keys, and useBookDetails loads the records for the few books on screen.
 */
export const useHomeData = (books: BookModel[] | null) => {
  // Reading time per day, from the same store the Reading Stats page uses.
  const daily = useMemo(() => {
    const util = new ReadingTimeUtil(ConfigService, {
      registerUnloadHandler: () => () => {},
    });
    return (util.getDailyTotals() || {}) as Record<string, number>;
  }, [books]);

  return useMemo(() => {
    const list = (books || [])
      .map((b) => b.key)
      .filter((k) => k && !collectionUtil.isCollection(k));
    const inLibrary = new Set(list);
    const recentKeys: string[] = ConfigService.getAllListConfig("recentBooks") || [];
    const recent = recentKeys.filter((k) => inLibrary.has(k));
    const progress = new Map(list.map((k) => [k, getProgress(k)]));
    const p = (key: string) => progress.get(key) || 0;

    // Newest imports first: a book's key is the time it was imported.
    const recentlyAdded = [...list]
      .sort((a, b) => Number(b) - Number(a) || (a < b ? 1 : -1))
      .slice(0, 16);
    // Books started but not finished, most recently read first.
    const inProgress = recent.filter((k) => p(k) > 0 && p(k) < 1);
    const featured: string | null =
      inProgress[0] || recent[0] || recentlyAdded[0] || null;
    const continueReading = inProgress.filter((k) => k !== featured);
    const finishedCount = list.filter((k) => p(k) >= 1).length;

    const shelfMap = ConfigService.getAllMapConfig("shelfList") || {};
    const shelfOrder: string[] = Array.from(
      new Set([
        ...(ConfigService.getAllListConfig("sortedShelfList") || []),
        ...Object.keys(shelfMap),
      ])
    );
    const shelves: HomeShelf[] = shelfOrder
      .map((name) => ({
        name,
        keys: (Array.isArray(shelfMap[name]) ? shelfMap[name] : []).filter(
          (k: string) => inLibrary.has(k)
        ),
      }))
      .filter((s) => s.keys.length > 0);

    const today = new Date();
    const todaySeconds = daily[dayKey(today)] || 0;
    let weekSeconds = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      weekSeconds += daily[dayKey(d)] || 0;
    }

    return {
      featured,
      featuredProgress: featured ? p(featured) : 0,
      continueReading,
      recentlyAdded,
      shelves,
      progressOf: p,
      daily,
      todaySeconds,
      weekSeconds,
      streak: currentStreak(daily),
      finishedCount,
      totalBooks: list.length,
    };
  }, [books, daily]);
};

/** Loads the records and cover images of the given books. */
export const useBookDetails = (keys: string[]) => {
  const [details, setDetails] = useState<{
    books: Record<string, BookModel>;
    covers: Record<string, string | undefined>;
  }>({ books: {}, covers: {} });
  const id = Array.from(new Set(keys)).join("|");
  useEffect(() => {
    let alive = true;
    (async () => {
      const unique = id ? id.split("|") : [];
      let records: BookModel[] = [];
      try {
        records = (await DatabaseService.getRecordsByKeys(unique, "books")) || [];
      } catch {
        records = [];
      }
      const books: Record<string, BookModel> = {};
      records.forEach((b) => b && (books[b.key] = b));
      if (alive) setDetails((prev) => ({ books, covers: prev.covers }));
      const entries = await Promise.all(
        records.map(async (book) => {
          try {
            const [exists, cover] = await Promise.all([
              CoverUtil.isCoverExist(book),
              CoverUtil.getCover(book),
            ]);
            return [book.key, exists && cover ? cover : undefined] as const;
          } catch {
            return [book.key, undefined] as const;
          }
        })
      );
      if (alive) setDetails({ books, covers: Object.fromEntries(entries) });
    })();
    return () => {
      alive = false;
    };
  }, [id]);
  return details;
};

/** Plain text from a book description that may contain HTML. */
export const plainText = (html: string): string => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
};

/** "45" + "min", or "1:20" + "h" for an hour or more. */
export const formatDuration = (seconds: number): { value: string; unit: string } => {
  const m = Math.round(seconds / 60);
  if (m < 60) return { value: String(m), unit: "min" };
  const h = Math.floor(m / 60);
  return { value: `${h}:${String(m % 60).padStart(2, "0")}`, unit: "h" };
};
