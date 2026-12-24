import { describe, expect, it } from "vitest";
import {
  countBooks,
  leaveOut,
  makeTiles,
  pickFrom,
  pickInOrder,
  statusOf,
  type Library,
} from "./listing";

const collection = (key: string, ...books: string[]) => ({
  key,
  name: key,
  books,
});
const library = (
  keys: string,
  ...collections: ReturnType<typeof collection>[]
): Library => ({
  keys: keys.split(" ").filter(Boolean),
  collections: new Map(collections.map((c) => [c.key, c])),
});
const keysOf = (tiles: { key: string }[]) =>
  tiles.map(({ key }) => key).join(" ");

describe("what the library lists", () => {
  const all = library("1 2 3 4 A E", collection("A", "2", "4"), collection("E"));

  it("puts a collection once in the place of its first book", () => {
    expect(keysOf(makeTiles(all.keys, all))).toBe("1 A 3");
    expect(keysOf(makeTiles(["4", "3"], all))).toBe("A 3");
    expect(keysOf(makeTiles(["A", "1"], all))).toBe("A 1");
  });

  it("lists empty collections only where it's asked to", () => {
    expect(keysOf(makeTiles(all.keys, all, { withEmpty: true }))).toBe(
      "1 A 3 E"
    );
  });

  it("counts the books inside that are in the library", () => {
    const some = library("1 2 A", collection("A", "2", "gone"));
    const tiles = makeTiles(some.keys, some);
    expect(countBooks(tiles)).toBe(2);
    expect(countBooks(makeTiles(["E"], all, { withEmpty: true }))).toBe(0);
  });

  it("puts pinned ones first, in the order of the list", () => {
    const pinned = ["3", "gone", "A", "2"];
    expect(keysOf(makeTiles(all.keys, all, { pinned }))).toBe("3 A 1");
  });

  it("picks favorites in their order and shelves in the library's", () => {
    expect(pickInOrder(all, ["3", "gone", "1"])).toEqual(["3", "1"]);
    expect(pickFrom(all, ["3", "gone", "1"])).toEqual(["1", "3"]);
  });

  it("hides a collection with a book on a shelf", () => {
    expect(leaveOut(all, new Set(["2"]))).toEqual(["1", "3", "E"]);
    expect(leaveOut(all, new Set(["A", "1"]))).toEqual(["3", "E"]);
  });

  it("tells the reading status", () => {
    expect([undefined, "", "0", "x", "0.01", 0.99, "1", 1.2].map(statusOf)).toEqual(
      [
        "unread",
        "unread",
        "unread",
        "unread",
        "reading",
        "reading",
        "finished",
        "finished",
      ]
    );
  });
});
