import { describe, expect, it } from "vitest";
import {
  authorSurnames,
  findMatches,
  isSameBook,
  normalizeTitle,
  searchRecords,
  toIsbn13,
} from "./matching";
import { csvToDrafts, parseCsv } from "./csvImport";
import { mapOpenLibraryDoc } from "./openLibrary";

describe("searchRecords", () => {
  const list = [
    { title: "Dubliners", author: "James Joyce", status: "read" as const },
    { title: "Ulysses", author: "James Joyce", status: "want" as const },
    { title: "Moby-Dick", author: "Herman Melville", status: "want" as const, linkedBookKey: "1" },
  ];
  const titles = (...args: any[]) =>
    searchRecords(list, args[0], args[1], args[2]).map((r) => r.title);

  it("matches part of the title or author, ignoring case and outer spaces", () => {
    expect(titles(" DUBL ")).toEqual(["Dubliners"]);
    expect(titles("joyce")).toEqual(["Dubliners", "Ulysses"]);
    expect(titles("tolstoy")).toEqual([]);
  });

  it("follows the reading status filter", () => {
    expect(titles("joyce", "finished")).toEqual(["Dubliners"]);
    expect(titles("joyce", "unread")).toEqual(["Ulysses"]);
    expect(titles("joyce", "reading")).toEqual([]);
  });

  it("leaves out records whose e-book is already shown", () => {
    expect(titles("moby", "", ["1"])).toEqual([]);
    expect(titles("moby", "", ["2"])).toEqual(["Moby-Dick"]);
  });
});

describe("matching", () => {
  it("converts ISBN-10 to ISBN-13", () => {
    expect(toIsbn13("0-14-143951-3")).toBe("9780141439518");
    expect(toIsbn13("978-0-14-143951-8")).toBe("9780141439518");
    expect(toIsbn13("123")).toBe("");
  });

  it("normalizes titles", () => {
    expect(normalizeTitle("The Brothers Karamazov: A Novel")).toBe("brothers karamazov");
    expect(normalizeTitle("Moby-Dick; or, The Whale")).toBe("moby dick or the whale");
    expect(normalizeTitle("Les Misérables")).toBe("miserables");
  });

  it("reads surnames in both name orders", () => {
    expect(authorSurnames("Fyodor Dostoevsky")).toEqual(["dostoevsky"]);
    expect(authorSurnames("Dostoevsky, Fyodor")).toEqual(["dostoevsky"]);
    expect(authorSurnames("Neil Gaiman & Terry Pratchett")).toEqual(["gaiman", "pratchett"]);
  });

  it("matches by ISBN across forms", () => {
    expect(isSameBook({ title: "A", isbn: "0141439513" }, { title: "B", isbn: "9780141439518" })).toBe(true);
    expect(isSameBook({ title: "Emma", isbn: "9780141439587" }, { title: "Emma", isbn: "9780141439518" })).toBe(false);
  });

  it("matches by title and author", () => {
    const record = { title: "Crime and Punishment", author: "Fyodor Dostoevsky" };
    expect(isSameBook(record, { name: "Crime & Punishment", author: "Dostoevsky, F." })).toBe(false);
    expect(isSameBook(record, { name: "Crime and Punishment (Penguin)", author: "Dostoevsky, Fyodor" })).toBe(true);
    expect(isSameBook(record, { name: "Crime and Punishment", author: "Someone Else" })).toBe(false);
    expect(isSameBook(record, { name: "Crime and Punishment", author: "" })).toBe(true);
    expect(
      findMatches(record, [
        { key: "1", name: "Crime and Punishment", author: "Fyodor Dostoyevsky" },
        { key: "2", name: "Crime and Punishment", author: "Fyodor Dostoevsky" },
      ]).map((b) => b.key)
    ).toEqual(["2"]);
  });
});

describe("csv import", () => {
  it("parses quotes, commas, new lines and a BOM", () => {
    expect(parseCsv('\ufeffa,b\r\n"x, y","say ""hi""\nthere"\r\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nthere'],
    ]);
  });

  it("reads a Goodreads export", () => {
    const csv = [
      "Book Id,Title,Author,Author l-f,ISBN,ISBN13,My Rating,Publisher,Binding,Number of Pages,Original Publication Year,Date Read,Bookshelves,Exclusive Shelf,My Review,Owned Copies",
      '1,"Anna Karenina","Leo Tolstoy","Tolstoy, Leo","=""0143035002""","=""9780143035008""",5,Penguin,Paperback,864,1877,2024/03/09,,read,"Loved it",1',
      '2,"War and Peace","Leo Tolstoy","Tolstoy, Leo","","",0,,Kindle Edition,,1869,,to-read,to-read,,0',
      '3,"",Someone,,,,,,,,,,,read,,',
    ].join("\n");
    const { drafts, skipped } = csvToDrafts(csv, "want");
    expect(skipped).toBe(1);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({
      title: "Anna Karenina",
      author: "Leo Tolstoy",
      isbn: "9780143035008",
      status: "read",
      rating: 5,
      pages: 864,
      year: "1877",
      dateRead: "2024-03-09",
      notes: "Loved it",
      copies: ["print"],
      source: "csv",
      sourceId: "1",
    });
    expect(drafts[1]).toMatchObject({ title: "War and Peace", status: "want", copies: [] });
    expect(drafts[1].rating).toBeUndefined();
  });

  it("uses the page's list when the file has no shelf column", () => {
    const { drafts } = csvToDrafts("Title,Author\nDubliners,James Joyce", "read");
    expect(drafts[0]).toMatchObject({ title: "Dubliners", author: "James Joyce", status: "read" });
  });
});

describe("open library", () => {
  it("maps a search result", () => {
    const result = mapOpenLibraryDoc({
      key: "/works/OL1W",
      title: "Middlemarch",
      author_name: ["George Eliot"],
      first_publish_year: 1871,
      isbn: ["0141439548", "9780141439549"],
      cover_i: 42,
      number_of_pages_median: 880,
    });
    expect(result).toMatchObject({
      sourceId: "/works/OL1W",
      title: "Middlemarch",
      author: "George Eliot",
      year: "1871",
      isbn: "9780141439549",
      pages: 880,
      cover: "https://covers.openlibrary.org/b/id/42-M.jpg",
    });
  });
});
