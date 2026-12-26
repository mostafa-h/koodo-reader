import type { ConfigService as ConfigServiceType } from "./configService";

/**
 * Reading time: totals per book and seconds per book per day.
 * Open replacement for Koodo's closed `ReadingTimeUtil`.
 *
 * Stored as:
 * - "readingTime":  { [bookKey]: totalSeconds }
 * - "readingStats": { ["YYYY-MM-DD"]: ["<bookKey>-<seconds>", ...] }
 */
export interface ReadingPlatform {
  /** Calls the handler when the app or page closes; returns an unregister. */
  registerUnloadHandler: (handler: () => void) => () => void;
  onBeforeClose?: () => void;
}
export interface DayPoint {
  date: string;
  seconds: number;
}
export interface ChartPoint {
  label: string;
  title: string;
  seconds: number;
}
export type RangePreset = "7d" | "30d" | "3m" | "6m" | "1y";
export interface BucketOptions {
  dailyLimit?: number;
  weeklyLimit?: number;
  monthlyLimit?: number;
  lang?: string;
}

const MONTHS_BACK: Record<string, number> = { "3m": 3, "6m": 6, "1y": 12 };
const LOCALES: Record<string, string> = {
  en: "en", zhCN: "zh-CN", zhTW: "zh-TW", slSI: "sl-SI", ja: "ja", ko: "ko", fr: "fr",
  de: "de", es: "es", it: "it", pt: "pt", ru: "ru", ar: "ar", hi: "hi", id: "id",
  tr: "tr", vi: "vi", th: "th", nl: "nl", pl: "pl", sv: "sv", ms: "ms",
};
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_NARROW = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad2 = (n: number) => String(n).padStart(2, "0");
/** Local date → "YYYY-MM-DD". */
const dateToKey = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
/** "YYYY-MM-DD" → local midnight. */
const parseDateKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** The days shown are those of our calendar, not of the Persian one. */
const toLocale = (lang?: string) =>
  ((lang && LOCALES[lang]) || lang || "en").replace(
    /^fa\b/,
    "fa-u-ca-gregory"
  );

const monthLabel = (month: number, lang?: string) => {
  try {
    return new Intl.DateTimeFormat(toLocale(lang), { month: "short" }).format(
      new Date(2024, month, 1)
    );
  } catch {
    return MONTH_SHORT[month] ?? "";
  }
};
const monthYearLabel = (date: Date, lang?: string) => {
  try {
    return new Intl.DateTimeFormat(toLocale(lang), { year: "numeric", month: "long" }).format(date);
  } catch {
    return `${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
  }
};
/** Splits "<bookKey>-<seconds>" (book keys can contain "-"). */
const splitEntry = (entry: string) => {
  const at = entry.lastIndexOf("-");
  return { bookKey: entry.substring(0, at), seconds: parseInt(entry.substring(at + 1), 10) || 0 };
};

export class ReadingTimeUtil {
  static RANGE_PRESETS: RangePreset[] = ["7d", "30d", "3m", "6m", "1y"];

  private configService: typeof ConfigServiceType;
  private platform: ReadingPlatform;
  private bookKey = "";
  private sessionStart = 0;
  private unregisterUnload: (() => void) | null = null;

  constructor(configService: typeof ConfigServiceType, platform: ReadingPlatform) {
    this.configService = configService;
    this.platform = platform;
  }

  private stats(): Record<string, string[]> {
    return this.configService.getAllMapConfig("readingStats") || {};
  }
  private getDailySeconds(bookKey: string, date: string) {
    const entry = (this.stats()[date] || []).find((e) => e.startsWith(bookKey + "-"));
    if (!entry) return 0;
    const parts = entry.split("-");
    return parseInt(parts[parts.length - 1], 10) || 0;
  }
  private setDailySeconds(bookKey: string, date: string, seconds: number) {
    const others = (this.stats()[date] || []).filter((e) => !e.startsWith(bookKey + "-"));
    this.configService.setOneMapConfig(date, [...others, `${bookKey}-${seconds}`], "readingStats");
  }

  /** Starts timing a book; time is saved on stop() or when the app closes. */
  start(bookKey: string) {
    this.bookKey = bookKey;
    this.sessionStart = Date.now();
    this.unregisterUnload = this.platform.registerUnloadHandler(() => {
      this.commit();
      this.platform.onBeforeClose?.();
    });
  }
  stop() {
    this.commit();
    this.unregisterUnload?.();
    this.unregisterUnload = null;
    this.bookKey = "";
    this.sessionStart = 0;
  }
  /** Saves the time since start() (sessions under a second are dropped). */
  commit() {
    if (!this.bookKey || !this.sessionStart) return;
    const elapsed = Date.now() - this.sessionStart;
    this.sessionStart = 0;
    if (elapsed < 1000) return;
    const seconds = Math.round(elapsed / 1000);
    const total = this.configService.getObjectConfig(this.bookKey, "readingTime", 0);
    this.configService.setObjectConfig(this.bookKey, total + seconds, "readingTime");
    const today = dateToKey(new Date());
    this.setDailySeconds(this.bookKey, today, this.getDailySeconds(this.bookKey, today) + seconds);
  }

  getTotalSeconds(bookKey: string): number {
    return this.configService.getObjectConfig(bookKey, "readingTime", 0);
  }
  getDailySecondsForBook(bookKey: string, date: string) {
    return this.getDailySeconds(bookKey, date);
  }
  getDayStats(date: string) {
    return (this.stats()[date] || []).map(splitEntry);
  }
  getAllDates(): string[] {
    return Object.keys(this.stats());
  }
  getAllBookKeys(): string[] {
    const keys = new Set<string>();
    Object.values(this.stats()).forEach((entries) =>
      (entries || []).forEach((e) => keys.add(splitEntry(e).bookKey))
    );
    return Array.from(keys);
  }
  getBookTotals(): Record<string, number> {
    const totals: Record<string, number> = {};
    Object.values(this.stats()).forEach((entries) =>
      (entries || []).forEach((e) => {
        const { bookKey, seconds } = splitEntry(e);
        totals[bookKey] = (totals[bookKey] || 0) + seconds;
      })
    );
    return totals;
  }
  /** Seconds per day, for all books or one book. */
  getDailyTotals(bookKey?: string): Record<string, number> {
    const totals: Record<string, number> = {};
    const stats = this.stats();
    for (const date of Object.keys(stats)) {
      totals[date] = (stats[date] || []).reduce((sum, e) => {
        const entry = splitEntry(e);
        return !bookKey || entry.bookKey === bookKey ? sum + entry.seconds : sum;
      }, 0);
    }
    return totals;
  }
  /** One point per day from start to end (inclusive). */
  getRangeStats(start: string, end: string, bookKey?: string): DayPoint[] {
    const from = parseDateKey(start);
    const to = parseDateKey(end);
    if (from > to) return [];
    const totals = this.getDailyTotals(bookKey);
    const points: DayPoint[] = [];
    for (const day = new Date(from); day <= to; day.setDate(day.getDate() + 1)) {
      const key = dateToKey(day);
      points.push({ date: key, seconds: totals[key] || 0 });
    }
    return points;
  }
  getDateRange(preset: RangePreset, today = new Date()) {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (preset === "7d") start.setDate(start.getDate() - 6);
    else if (preset === "30d") start.setDate(start.getDate() - 29);
    else {
      // Same day N months back, clamped to that month's length.
      const day = start.getDate();
      start.setDate(1);
      start.setMonth(start.getMonth() - MONTHS_BACK[preset]);
      const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
      start.setDate(Math.min(day, lastDay));
    }
    return { start: dateToKey(start), end: dateToKey(today) };
  }
  getChartPoints(start: string, end: string, bookKey?: string, options: BucketOptions = {}) {
    return ReadingTimeUtil.bucketStats(this.getRangeStats(start, end, bookKey), options);
  }
  /** Longest run of reading days within the last year. */
  getLongestStreak(totals?: Record<string, number>, today = new Date()) {
    const daily = totals || this.getDailyTotals();
    let longest = 0;
    let current = 0;
    for (let i = 0; i < 365; i++) {
      const key = dateToKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i));
      if ((daily[key] || 0) > 0) {
        current++;
        longest = Math.max(longest, current);
      } else current = 0;
    }
    return longest;
  }

  static dateToKey(date: Date) {
    return dateToKey(date);
  }
  static parseDateKey(key: string) {
    return parseDateKey(key);
  }
  static formatDuration(seconds: number) {
    if (seconds < 60) return `${seconds}s`;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  }
  static getDateLocale(lang?: string) {
    return toLocale(lang);
  }
  static formatMonthLabel(month: number, lang?: string) {
    return monthLabel(month, lang);
  }
  static formatMonthYearLabel(date: Date, lang?: string) {
    return monthYearLabel(date, lang);
  }
  /** Sunday-first weekday labels. */
  static getWeekdayLabels(lang?: string, width: "narrow" | "short" = "narrow") {
    const sunday = new Date(2024, 0, 7);
    try {
      const format = new Intl.DateTimeFormat(toLocale(lang), { weekday: width });
      return Array.from({ length: 7 }, (_, i) =>
        format.format(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i))
      );
    } catch {
      return width === "short" ? WEEKDAY_SHORT : WEEKDAY_NARROW;
    }
  }
  static getBucketUnit(days: number, options: BucketOptions = {}) {
    const { dailyLimit = 31, weeklyLimit = 180, monthlyLimit = 1100 } = options;
    if (days <= dailyLimit) return "day";
    if (days <= weeklyLimit) return "week";
    if (days <= monthlyLimit) return "month";
    return "year";
  }
  /** Groups daily points into days, weeks, months or years for a chart. */
  static bucketStats(points: DayPoint[], options: BucketOptions = {}): ChartPoint[] {
    if (points.length === 0) return [];
    const unit = ReadingTimeUtil.getBucketUnit(points.length, options);
    const short = (key: string) => {
      const d = parseDateKey(key);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    };
    const buckets: { start: string; end: string; seconds: number }[] = [];
    if (unit === "day") {
      points.forEach((p) => buckets.push({ start: p.date, end: p.date, seconds: p.seconds }));
    } else if (unit === "week") {
      for (let i = 0; i < points.length; i += 7) {
        const week = points.slice(i, i + 7);
        buckets.push({
          start: week[0].date,
          end: week[week.length - 1].date,
          seconds: week.reduce((sum, p) => sum + p.seconds, 0),
        });
      }
    } else {
      const prefix = unit === "month" ? 7 : 4; // "YYYY-MM" or "YYYY"
      points.forEach((p) => {
        const last = buckets[buckets.length - 1];
        if (last && last.start.slice(0, prefix) === p.date.slice(0, prefix)) {
          last.end = p.date;
          last.seconds += p.seconds;
        } else buckets.push({ start: p.date, end: p.date, seconds: p.seconds });
      });
    }
    const lang = options.lang || "en";
    return buckets.map((b) => {
      const startDate = parseDateKey(b.start);
      let label = short(b.start);
      let title = b.start;
      if (unit === "month") {
        label = monthLabel(startDate.getMonth(), lang);
        title = monthYearLabel(startDate, lang);
      } else if (unit === "year") {
        label = b.start.slice(0, 4);
        title = label;
      } else if (b.start !== b.end) {
        title = `${short(b.start)} – ${short(b.end)}`;
      }
      return { label, title, seconds: b.seconds };
    });
  }
}

export default ReadingTimeUtil;
