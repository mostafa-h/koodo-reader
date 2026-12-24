/**
 * Questions about stored settings that every tile of the library asks. The
 * parsed table is kept for as long as its stored text stays the same.
 */
import { ConfigService } from "../core";
import type { Collection } from "../core/collectionUtil";

const cached = <T>(name: string, make: (stored: unknown) => T) => {
  let text: string | null | undefined;
  let value: T;
  return (): T => {
    const now = ConfigService.getItem(name);
    if (text === undefined || now !== text) {
      let stored: unknown = null;
      try {
        stored = JSON.parse(now || "null");
      } catch {
        // Damaged text counts as empty.
      }
      value = make(stored);
      text = now;
    }
    return value;
  };
};

const toSet = (stored: unknown) =>
  new Set<string>(Array.isArray(stored) ? stored : []);

const getFavorites = cached("favoriteBooks", toSet);
const getPinned = cached("topBooks", toSet);
const getLocations = cached("recordLocation", (stored) =>
  stored && typeof stored === "object"
    ? new Map<string, any>(Object.entries(stored))
    : new Map<string, any>()
);

export const getBookRecordLocation = (key: string): any =>
  getLocations().get(key) || null;

export const isFavoriteKey = (key: string): boolean => getFavorites().has(key);

export const isTopKey = (key: string): boolean => getPinned().has(key);

export const isCollectionFavorite = (collection: Collection): boolean =>
  [collection.key, ...collection.books].some(isFavoriteKey);

const getProgress = (key: string): number => {
  const progress = parseFloat(getBookRecordLocation(key)?.percentage);
  return Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
};

export const getCollectionPercentageNumber = ({ books }: Collection): number =>
  books.length
    ? books.reduce((sum, key) => sum + getProgress(key), 0) / books.length
    : 0;

export const getCollectionPercentage = (collection: Collection): string =>
  collection.books.length
    ? String(getCollectionPercentageNumber(collection))
    : "";

export const getCollectionReadingStatus = ({
  books,
}: Collection): "unread" | "reading" | "finished" => {
  const progress = books.map(getProgress);
  if (!progress.some((value) => value > 0)) return "unread";
  return progress.every((value) => value >= 1) ? "finished" : "reading";
};
