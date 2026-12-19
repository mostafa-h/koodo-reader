import { useEffect, useState } from "react";
import BookModel from "../../models/Book";
import DatabaseService from "../../utils/storage/databaseService";

/**
 * Full book records (title, author, ISBN…) for the given library keys.
 * The store's book list can hold only keys, depending on the sort order.
 */
export const useLibraryRecords = (keys: string[]) => {
  const [records, setRecords] = useState<BookModel[]>([]);
  const id = keys.join("|");
  useEffect(() => {
    let alive = true;
    (async () => {
      let found: BookModel[] = [];
      try {
        found = id ? (await DatabaseService.getRecordsByKeys(id.split("|"), "books")) || [] : [];
      } catch {
        found = [];
      }
      if (alive) setRecords(found.filter(Boolean));
    })();
    return () => {
      alive = false;
    };
  }, [id]);
  return records;
};
