import { describe, expect, it } from "vitest";
import { filterNotes, getBookChoices } from "./filter";

const note = (key: string, bookKey: string, tag?: string[]): any => ({
  key,
  bookKey,
  tag,
});
const notes = [note("1", "a", ["x"]), note("2", "a", ["y"]), note("3", "b")];
const keys = (book: string, tags: string[]) =>
  filterNotes(notes, book, tags)
    .map(({ key }) => key)
    .join("");

describe("choosing notes", () => {
  it("goes by book and tags together", () => {
    expect(keys("", [])).toBe("123");
    expect(keys("a", [])).toBe("12");
    expect(keys("", ["x", "y"])).toBe("12");
    expect(keys("a", ["y"])).toBe("2");
    expect(keys("b", ["y"])).toBe("");
  });

  it("tells books with one name apart", () => {
    const books = [
      { key: "1", name: "Same", author: "B" },
      { key: "2", name: "Same", author: "A" },
      { key: "3", name: "Same", author: "A" },
      { key: "4", name: "Other", author: "A" },
    ];
    expect(getBookChoices(books).map(({ key, label }) => [key, label])).toEqual(
      [
        ["4", "Other"],
        ["2", "Same – A"],
        ["3", "Same – A (2)"],
        ["1", "Same – B"],
      ]
    );
  });
});
