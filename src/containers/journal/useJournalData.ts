import { useEffect, useMemo, useState } from "react";
import {
  CollectionUtil,
  ConfigService,
  ReadingTimeUtil,
} from "../../assets/lib/kookit-extra-browser.min";
import BookModel from "../../models/Book";
import NoteModel from "../../models/Note";
import DatabaseService from "../../utils/storage/databaseService";
import { dayKey, getProgress } from "../home/useHomeData";

const collectionUtil = new CollectionUtil(ConfigService);

export const DEFAULT_DAILY_GOAL = 30;
export const DEFAULT_YEARLY_GOAL = 12;
export const HEATMAP_WEEKS = 53;

export const readDailyGoal = () =>
  parseInt(ConfigService.getReaderConfig("dailyReadingGoal") || "", 10) ||
  DEFAULT_DAILY_GOAL;
export const readYearlyGoal = () =>
  parseInt(ConfigService.getReaderConfig("yearlyBookGoal") || "", 10) ||
  DEFAULT_YEARLY_GOAL;

/** The last day each book has recorded reading time, as YYYY-MM-DD. */
const lastReadDays = (): Record<string, string> => {
  const stats = (ConfigService.getAllMapConfig("readingStats") || {}) as Record<
    string,
    string[]
  >;
  const last: Record<string, string> = {};
  for (const date of Object.keys(stats).sort()) {
    const entries = Array.isArray(stats[date]) ? stats[date] : [];
    for (const entry of entries) {
      const cut = String(entry).lastIndexOf("-");
      if (cut > 0) last[String(entry).slice(0, cut)] = date;
    }
  }
  return last;
};

const streaks = (daily: Record<string, number>) => {
  // Current: consecutive days ending today, or yesterday if today has none.
  const d = new Date();
  if (!daily[dayKey(d)]) d.setDate(d.getDate() - 1);
  let current = 0;
  while (daily[dayKey(d)] > 0) {
    current++;
    d.setDate(d.getDate() - 1);
  }
  // Longest: walk the recorded days in order.
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of Object.keys(daily).sort()) {
    if (!(daily[key] > 0)) continue;
    const date = ReadingTimeUtil.parseDateKey(key) as Date;
    const next: Date | null = prev ? new Date(prev) : null;
    next?.setDate(next.getDate() + 1);
    run = next && dayKey(next) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = date;
  }
  return { current, longest: Math.max(longest, current) };
};

export interface HeatmapCell {
  key: string;
  seconds: number;
  inFuture: boolean;
}

/**
 * Everything the Journal shows. Reading time comes from the same store as
 * the Reading Stats page; "finished" means reading progress reached 100%,
 * and a finished book counts towards the year of its last reading day.
 * Koodo keeps no finishing date, so the year goal is a close estimate.
 */
export const useJournalData = (books: BookModel[] | null) => {
  const data = useMemo(() => {
    const util = new ReadingTimeUtil(ConfigService, {
      registerUnloadHandler: () => () => {},
    });
    const daily = (util.getDailyTotals() || {}) as Record<string, number>;
    const bookTotals = (util.getBookTotals() || {}) as Record<string, number>;
    const lastRead = lastReadDays();

    const library = (books || [])
      .map((b) => b.key)
      .filter((k) => k && !collectionUtil.isCollection(k));
    const inLibrary = new Set(library);

    const today = new Date();
    const todayKey = dayKey(today);
    const year = String(today.getFullYear());

    const finished = library.filter((k) => getProgress(k) >= 1);
    // Without recorded reading time, the import date (a book's key is its
    // import time) stands in for the finishing date.
    const finishedThisYear = finished.filter((k) => {
      if (lastRead[k]) return lastRead[k].startsWith(year);
      const imported = new Date(Number(k));
      return !isNaN(imported.getTime()) && imported.getFullYear() === +year;
    });

    let totalSeconds = 0;
    let yearSeconds = 0;
    let activeDays = 0;
    for (const [key, seconds] of Object.entries(daily)) {
      if (!(seconds > 0)) continue;
      totalSeconds += seconds;
      activeDays++;
      if (key.startsWith(year)) yearSeconds += seconds;
    }

    // The last seven days, oldest first.
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return { date: d, key: dayKey(d), seconds: daily[dayKey(d)] || 0 };
    });

    // Heatmap columns are weeks (Monday first), ending with this week.
    const start = new Date(today);
    const mondayOffset = (today.getDay() + 6) % 7;
    start.setDate(today.getDate() - mondayOffset - (HEATMAP_WEEKS - 1) * 7);
    const heatmap: HeatmapCell[][] = [];
    for (let w = 0; w < HEATMAP_WEEKS; w++) {
      const column: HeatmapCell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(start);
        date.setDate(start.getDate() + w * 7 + d);
        const key = dayKey(date);
        column.push({
          key,
          seconds: daily[key] || 0,
          inFuture: key > todayKey,
        });
      }
      heatmap.push(column);
    }

    const topBooks = Object.entries(bookTotals)
      .filter(([key, seconds]) => inLibrary.has(key) && seconds > 0)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([key, seconds]) => ({ key, seconds }));

    return {
      daily,
      todaySeconds: daily[todayKey] || 0,
      week,
      heatmap,
      ...streaks(daily),
      totalSeconds,
      yearSeconds,
      activeDays,
      averageSeconds: activeDays ? Math.round(totalSeconds / activeDays) : 0,
      finishedCount: finished.length,
      finishedThisYear: finishedThisYear.length,
      topBooks,
      totalBooks: library.length,
    };
  }, [books]);

  return data;
};

/** The latest notes and highlights, newest first. */
export const useRecentNotes = (limit: number) => {
  const [notes, setNotes] = useState<NoteModel[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      let records: NoteModel[] = [];
      try {
        records = (await DatabaseService.getAllRecords("notes")) || [];
      } catch {
        records = [];
      }
      // A note's key is its creation time; its date is a fallback.
      const when = (n: NoteModel) =>
        Number(n.key) ||
        (n.date
          ? new Date(n.date.year, n.date.month - 1, n.date.day).getTime()
          : 0);
      records.sort((a, b) => when(b) - when(a));
      if (alive) setNotes(records.slice(0, limit));
    })();
    return () => {
      alive = false;
    };
  }, [limit]);
  return notes;
};
