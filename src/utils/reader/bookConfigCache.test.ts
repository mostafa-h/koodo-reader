import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
});

import {
  getBookRecordLocation,
  getCollectionPercentage,
  getCollectionPercentageNumber,
  getCollectionReadingStatus,
  isCollectionFavorite,
  isFavoriteKey,
  isTopKey,
} from "./bookConfigCache";

const save = (name: string, value: unknown) =>
  stored.set(name, JSON.stringify(value));
const collection = (...books: string[]) => ({ key: "c", name: "C", books });

describe("settings the tiles ask about", () => {
  beforeEach(() => stored.clear());

  it("follows changes of the stored lists", () => {
    expect(isFavoriteKey("1")).toBe(false);
    save("favoriteBooks", ["1"]);
    save("topBooks", ["2"]);
    expect([isFavoriteKey("1"), isFavoriteKey("2")]).toEqual([true, false]);
    expect([isTopKey("1"), isTopKey("2")]).toEqual([false, true]);
    save("favoriteBooks", []);
    expect(isFavoriteKey("1")).toBe(false);
  });

  it("parses a table once for the same text", () => {
    save("recordLocation", { a: { percentage: "0.5" } });
    const first = getBookRecordLocation("a");
    expect(getBookRecordLocation("a")).toBe(first);
    expect(getBookRecordLocation("b")).toBeNull();
    expect(getBookRecordLocation("toString")).toBeNull();
  });

  it("takes damaged text for nothing", () => {
    for (const text of ["{", "5", "null", '"x"']) {
      for (const name of ["favoriteBooks", "topBooks", "recordLocation"])
        stored.set(name, text);
      expect(isFavoriteKey("x")).toBe(false);
      expect(isTopKey("x")).toBe(false);
      expect(getBookRecordLocation("x")).toBeNull();
    }
  });

  it("knows a favorite collection by itself or by a book", () => {
    save("favoriteBooks", ["2"]);
    expect(isCollectionFavorite(collection("1", "2"))).toBe(true);
    expect(isCollectionFavorite(collection("1"))).toBe(false);
    save("favoriteBooks", ["c"]);
    expect(isCollectionFavorite(collection())).toBe(true);
  });

  it("averages the progress of a collection's books", () => {
    save("recordLocation", {
      a: { percentage: "1" },
      b: { percentage: 0.5 },
      odd: { percentage: "much" },
      empty: {},
    });
    expect(getCollectionPercentageNumber(collection("a", "b"))).toBe(0.75);
    expect(
      getCollectionPercentageNumber(collection("a", "odd", "empty", "gone"))
    ).toBe(0.25);
    expect(getCollectionPercentageNumber(collection())).toBe(0);
    expect(getCollectionPercentage(collection("a", "b"))).toBe("0.75");
    expect(getCollectionPercentage(collection("gone"))).toBe("0");
    expect(getCollectionPercentage(collection())).toBe("");
  });

  it("tells the reading status of a collection", () => {
    save("recordLocation", {
      done: { percentage: "1" },
      half: { percentage: "0.5" },
      zero: { percentage: "0" },
    });
    const status = (...books: string[]) =>
      getCollectionReadingStatus(collection(...books));
    expect(status()).toBe("unread");
    expect(status("zero", "gone")).toBe("unread");
    expect(status("half", "zero")).toBe("reading");
    expect(status("done", "zero")).toBe("reading");
    expect(status("done", "done")).toBe("finished");
  });
});
