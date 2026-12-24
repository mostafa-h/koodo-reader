import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
});
vi.mock("../../i18n", () => ({ default: { t: (text: string) => text } }));

import {
  addBooksToFavorite,
  addBooksToShelf,
  BOOK_DRAG_TYPE,
  filterNonCollectionKeys,
  getMovedFromSuffix,
  isBookDragEvent,
  isExternalFileDragEvent,
  moveBooksToTrash,
  parseBookDragData,
  setBookDragData,
} from "./bookDrag";

const save = (name: string, value: unknown) =>
  stored.set(name, JSON.stringify(value));
const read = (name: string) => JSON.parse(stored.get(name) || "null");
const drag = (data: Record<string, string> = {}, files = false): any => ({
  dataTransfer: {
    get types() {
      return [...Object.keys(data), ...(files ? ["Files"] : [])];
    },
    setData: (type: string, text: string) => (data[type] = text),
    getData: (type: string) => data[type] || "",
  },
});

describe("dragging books", () => {
  beforeEach(() => {
    stored.clear();
    save("bookCollection", {
      c: { key: "c", name: "C", books: ["1", "2"] },
    });
  });

  it("carries the keys", () => {
    const event = drag();
    setBookDragData(event, ["1", "c"]);
    expect(event.dataTransfer.effectAllowed).toBe("copy");
    expect(isBookDragEvent(event)).toBe(true);
    expect(parseBookDragData(event)).toEqual(["1", "c"]);
  });

  it("reads other data", () => {
    expect(parseBookDragData(drag())).toEqual([]);
    expect(parseBookDragData(drag({ [BOOK_DRAG_TYPE]: "123" }))).toEqual([
      "123",
    ]);
    expect(parseBookDragData(drag({ [BOOK_DRAG_TYPE]: "[1" }))).toEqual(["[1"]);
    expect(isBookDragEvent(drag({}, true))).toBe(false);
  });

  it("knows files from outside", () => {
    expect(isExternalFileDragEvent(drag({}, true))).toBe(true);
    expect(isExternalFileDragEvent(drag())).toBe(false);
    for (const type of [BOOK_DRAG_TYPE, "text/html", "text/uri-list"])
      expect(isExternalFileDragEvent(drag({ [type]: "x" }, true))).toBe(false);
  });

  it("leaves out collections and names the old ones", () => {
    expect(filterNonCollectionKeys(["1", "", "c", "3"])).toEqual(["1", "3"]);
    expect(getMovedFromSuffix([])).toBe("");
    expect(getMovedFromSuffix(["A", "B"])).toBe(
      " (Moved from collection: A, B)"
    );
  });

  it("puts books on a shelf, but no collections", () => {
    save("shelfList", { S: ["1"], New: null });
    expect(addBooksToShelf(["1", "3", "c"], "S")).toBe(1);
    expect(read("shelfList").S).toEqual(["3", "1"]);
    expect(addBooksToShelf(["1", "c"], "S")).toBe(0);
  });

  it("takes a new favorite out of the trash", () => {
    save("deletedBooks", ["3", "4"]);
    save("favoriteBooks", ["1"]);
    expect(addBooksToFavorite(["1", "3", "c"])).toBe(2);
    expect(read("favoriteBooks")).toEqual(["c", "3", "1"]);
    expect(read("deletedBooks")).toEqual(["4"]);
  });

  it("takes trashed books out of favorites and collections", () => {
    save("favoriteBooks", ["1", "c", "5"]);
    expect(moveBooksToTrash(["1", "c"])).toBe(2);
    expect(read("deletedBooks")).toEqual(["c", "1"]);
    expect(read("favoriteBooks")).toEqual(["5"]);
    expect(read("bookCollection").c.books).toEqual(["2"]);
    expect(moveBooksToTrash(["1"])).toBe(0);
  });
});
