/**
 * Which tiles a page of the library shows, and in which order. Nothing here
 * reads settings by itself, so that it can be tested.
 */
import type { Collection } from "../../../utils/core/collectionUtil";

export type ReadingStatus = "" | "reading" | "unread" | "finished";

export interface Library {
  /** Keys of books and collections, sorted, without the trash. */
  keys: string[];
  /** By key, without those in the trash. */
  collections: Map<string, Collection>;
}

export interface Tile {
  key: string;
  /** Missing for a book. */
  collection?: Collection;
  /** How many books it stands for. */
  count: number;
}

interface Options {
  /** Also list collections without a book. */
  withEmpty?: boolean;
  pinned?: string[];
}

export const statusOf = (percentage: unknown): Exclude<ReadingStatus, ""> => {
  const value = parseFloat(String(percentage));
  if (value >= 1) return "finished";
  return value > 0 ? "reading" : "unread";
};

/** The keys in the order of `list`. */
export const pickInOrder = (library: Library, list: string[]): string[] => {
  const known = new Set(library.keys);
  return list.filter((key) => known.has(key));
};

/** The keys that are in `list`, in the library's order. */
export const pickFrom = (library: Library, list: string[]): string[] => {
  const wanted = new Set(list);
  return library.keys.filter((key) => wanted.has(key));
};

/** Everything that isn't in `hidden`, by itself or through a book inside. */
export const leaveOut = (library: Library, hidden: Set<string>): string[] => {
  const byBook = collectionsByBook(library);
  const isHidden = (key: string) => {
    const collection = library.collections.get(key) || byBook.get(key);
    return (
      hidden.has(key) ||
      (!!collection &&
        [collection.key, ...collection.books].some((k) => hidden.has(k)))
    );
  };
  return library.keys.filter((key) => !isHidden(key));
};

const collectionsByBook = ({ collections }: Library) => {
  const byBook = new Map<string, Collection>();
  for (const collection of collections.values())
    for (const book of collection.books) byBook.set(book, collection);
  return byBook;
};

/** Puts collections in the place of their first book, and pinned ones first. */
export const makeTiles = (
  keys: string[],
  library: Library,
  { withEmpty = false, pinned = [] }: Options = {}
): Tile[] => {
  const known = new Set(library.keys);
  const byBook = collectionsByBook(library);
  const tiles = new Map<string, Tile>();
  for (const key of new Set(keys)) {
    const collection = library.collections.get(key) || byBook.get(key);
    if (!collection) {
      tiles.set(key, { key, count: 1 });
      continue;
    }
    if (tiles.has(collection.key)) continue;
    const count = collection.books.filter((book) => known.has(book)).length;
    if (count || withEmpty)
      tiles.set(collection.key, { key: collection.key, collection, count });
  }
  const first = pinned.flatMap((key) => tiles.get(key) ?? []);
  first.forEach((tile) => tiles.delete(tile.key));
  return [...first, ...tiles.values()];
};

export const countBooks = (tiles: Tile[]): number =>
  tiles.reduce((sum, tile) => sum + tile.count, 0);
