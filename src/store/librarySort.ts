/** The books and collections of the library in the order the user chose. */
import { CollectionUtil, ConfigService } from "../utils/core";
import BookUtil from "../utils/file/bookUtil";
import DatabaseService from "../utils/storage/databaseService";

export interface SortCode {
  /** 1 recent, 2 name, 3 added, 4 time read, 5 author, 6 progress, 7 size. */
  sort: number;
  /** 1 ascending, 2 descending. */
  order: number;
}

export interface LibraryKey {
  key: string;
}

export const DESCENDING = 2;

const collectionUtil = new CollectionUtil(ConfigService);

export const isDeletedKey = (key: string) => collectionUtil.isDeletedKey(key);

export const readSortCode = (name: string): SortCode => {
  try {
    const { sort, order } = JSON.parse(ConfigService.getReaderConfig(name));
    if (sort && order) return { sort, order };
  } catch {
    // Nothing is stored, or something broken.
  }
  return { sort: 1, order: DESCENDING };
};

const compareNames = (a = "", b = "") =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** Those with a number first, highest first; the others keep their order. */
const byNumber = (keys: string[], numberOf: (key: string) => number | null) => {
  const known = keys.filter((key) => numberOf(key) !== null);
  return [
    ...known.sort((a, b) => numberOf(b)! - numberOf(a)!),
    ...keys.filter((key) => numberOf(key) === null),
  ];
};

const readPercentage = (key: string): number | null => {
  const collection = collectionUtil.getCollection(key);
  if (collection)
    return collectionUtil.getCollectionPercentageNumber(collection);
  const value = parseFloat(
    ConfigService.getObjectConfig(key, "recordLocation", {}).percentage
  );
  return isNaN(value) ? null : value;
};

const sortKeys = async (
  books: string[],
  { sort, order }: SortCode
): Promise<string[]> => {
  const isDown = order === DESCENDING;
  const turn = (keys: string[]) => (isDown ? keys : keys.reverse());
  const collections = collectionUtil.getCollectionList();
  const all = [...books, ...collections.map(({ key }) => key)];
  const collectionsByName = () =>
    [...collections]
      .sort((a, b) => compareNames(a.name, b.name))
      .map(({ key }) => key);

  switch (sort) {
    case 2: {
      const names = await BookUtil.getBookNamesMapByKeys(books);
      for (const { key, name } of collections) names[key] = name;
      return all.sort((a, b) =>
        isDown
          ? compareNames(names[b], names[a])
          : compareNames(names[a], names[b])
      );
    }
    case 3:
      return all.sort((a, b) =>
        isDown ? Number(b) - Number(a) : Number(a) - Number(b)
      );
    case 4: {
      const times = ConfigService.getAllObjectConfig("readingTime");
      return [
        ...turn(byNumber(books, (key) => Number(times[key]) || null)),
        ...collectionsByName(),
      ];
    }
    case 5:
    case 7: {
      const sorted = await BookUtil.getBookKeysWithSort(
        sort === 5 ? "author" : "size",
        isDown ? "DESC" : "ASC"
      );
      return [...sorted.map(({ key }) => key), ...collectionsByName()];
    }
    case 6: {
      const progress = new Map(all.map((key) => [key, readPercentage(key)]));
      return turn(byNumber(all, (key) => progress.get(key) ?? null));
    }
    default: {
      const recent = ConfigService.getAllListConfig("recentBooks");
      const there = new Set(all);
      const first = new Set<string>(recent.filter((key) => there.has(key)));
      return turn([...first, ...all.filter((key) => !first.has(key))]);
    }
  }
};

/** What is in the library, sorted, and what is in the trash. */
export const listLibrary = async (code: SortCode) => {
  const sorted = await sortKeys(
    await DatabaseService.getAllRecordKeys("books"),
    code
  );
  const there = new Set(sorted);
  // The trash keeps its own order: deleted last, shown first.
  const deleted = ConfigService.getAllListConfig("deletedBooks") as string[];
  return {
    books: sorted.filter((key) => !isDeletedKey(key)).map((key) => ({ key })),
    deletedBooks: deleted
      .filter((key) => there.has(key))
      .map((key) => ({ key })),
  };
};
