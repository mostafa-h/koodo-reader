import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
});

const { calls, broken, note } = vi.hoisted(() => {
  const calls: string[] = [];
  const broken = new Set<string>();
  const note = (name: string) => async (key: string, more?: string) => {
    calls.push([name, key, more].filter(Boolean).join(" "));
    if (broken.has(`${name} ${key}`)) throw new Error("broken");
  };
  return { calls, broken, note };
});
vi.mock("./databaseService", () => ({
  isFolderMode: () => false,
  default: {
    getRecord: async (key: string) =>
      key === "2" ? null : { key, format: "PDF" },
    deleteRecord: note("record"),
    deleteRecordsByBookKey: note("notes"),
  },
}));
vi.mock("../file/bookUtil", () => ({ default: { deleteBook: note("file") } }));
vi.mock("../file/coverUtil", () => ({
  default: { deleteCover: note("cover") },
}));

import { deleteForGood, moveToTrash, takeOffShelf } from "./removeBooks";

const save = (name: string, value: unknown) =>
  stored.set(name, JSON.stringify(value));
const read = (name: string) => JSON.parse(stored.get(name) || "null");

describe("removing books", () => {
  beforeEach(() => {
    stored.clear();
    calls.length = 0;
    broken.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    save("bookCollection", { c: { key: "c", name: "C", books: ["3", "4"] } });
    save("shelfList", { A: ["1", "c", "3"], B: ["1", "2"] });
    save("favoriteBooks", ["1", "2", "c"]);
    save("topBooks", ["1", "4"]);
    save("deletedBooks", ["2"]);
    save("recordLocation", { "1": { percentage: "1" }, "2": {} });
  });

  it("takes a collection and its books off one shelf", () => {
    takeOffShelf(["c"], "A");
    expect(read("shelfList")).toEqual({ A: ["1"], B: ["1", "2"] });
    expect(read("deletedBooks")).toEqual(["2"]);
  });

  it("moves books and collections to the trash", () => {
    moveToTrash(["1", "c"]);
    expect(read("deletedBooks")).toEqual(["4", "3", "1", "2"]);
    expect(read("favoriteBooks")).toEqual(["2"]);
    expect(read("bookCollection")).toEqual({});
    expect(read("shelfList").B).toEqual(["1", "2"]);
    expect(calls).toEqual([]);
  });

  it("leaves nothing of a book that is deleted for good", async () => {
    expect(await deleteForGood(["1"])).toBe(true);
    expect(read("shelfList")).toEqual({ A: ["c", "3"], B: ["2"] });
    expect(read("favoriteBooks")).toEqual(["2", "c"]);
    expect(read("topBooks")).toEqual(["4"]);
    expect(read("deletedBooks")).toEqual(["2"]);
    expect(read("recordLocation")).toEqual({ "2": {} });
    expect(calls).toEqual([
      "record 1 books",
      "file 1 pdf",
      "cover 1",
      "file cache-1 zip",
      "notes 1 bookmarks",
      "notes 1 notes",
    ]);
  });

  it("goes on when one book fails, and keeps what belongs to that", async () => {
    broken.add("record 3");
    expect(await deleteForGood(["c", "2"])).toBe(false);
    expect(read("bookCollection")).toEqual({});
    expect(read("shelfList").A).toEqual(["1", "3"]);
    expect(read("topBooks")).toEqual(["1"]);
    expect(calls).toContain("file 2 epub");
    expect(calls).not.toContain("file 3 pdf");
  });

  it("doesn't mind a file that can't be deleted", async () => {
    broken.add("file 1");
    expect(await deleteForGood(["1"])).toBe(true);
    expect(calls).toContain("notes 1 notes");
  });
});
