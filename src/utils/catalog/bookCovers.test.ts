import { describe, expect, it, vi } from "vitest";
import { CoverJob, findCoverUrl, getCovers, largeCover } from "./bookCovers";
import { recordPatch, recordToForm } from "./recordForm";
import { applyFound } from "../../components/dialogs/editDialog/applyFound";

const result = (title: string, author: string, cover?: string) => ({
  sourceId: title,
  title,
  author,
  cover,
});

describe("findCoverUrl", () => {
  it("takes the first matching book that has a cover", async () => {
    const search = async () => [
      result("Emma: A Study Guide", "Some Critic", "guide"),
      result("Emma", "Jane Austen"),
      result("Emma", "Jane Austen", "emma"),
    ];
    expect(await findCoverUrl({ name: "Emma", author: "Austen, Jane" }, search)).toBe("emma");
  });

  it("matches a title with its long subtitle", async () => {
    const search = async () => [
      result("Moby Dick; or, The Whale", "Herman Melville", "whale"),
    ];
    expect(
      await findCoverUrl({ name: "Moby-Dick", author: "Herman Melville" }, search)
    ).toBe("whale");
  });

  it("never guesses from a title alone", async () => {
    const search = vi.fn(async () => [result("Scanned", "Anyone", "x")]);
    expect(await findCoverUrl({ name: "Scanned", author: "" }, search)).toBeUndefined();
    expect(search).not.toHaveBeenCalled();
    expect(
      await findCoverUrl({ name: "Scanned", author: "Jo Reed" }, async () => [
        result("Scanned", "", "x"),
        result("Scanned", "Anyone", "y"),
      ])
    ).toBeUndefined();
  });

  it("looks by ISBN first, then by title and author", async () => {
    const search = vi.fn(async (query: string) =>
      query.startsWith("978") ? [] : [result("Emma", "Jane Austen", "emma")]
    );
    const book = { name: "Emma", author: "Jane Austen", isbn: "0-14-143951-3" };
    expect(await findCoverUrl(book, search)).toBe("emma");
    expect(search.mock.calls.map((call) => call[0])).toEqual([
      "9780141439518",
      "Emma Jane Austen",
    ]);
  });
});

describe("getCovers", () => {
  const run = async (replace: boolean) => {
    const save = vi.fn(async (url: string) => {
      if (url === "broken") throw new Error("404");
    });
    const job = (name: string, hasCover = false): CoverJob => ({
      name, author: "Jane Austen", hasCover, save,
    });
    const outcomes: string[] = [];
    await getCovers([job("Emma", true), job("Persuasion"), job("Lost"), job("Broken")], {
      replace,
      isCancelled: () => false,
      onDone: (done, outcome) => outcomes.push(`${done.name} ${outcome}`),
      search: async (query) => {
        const name = query.split(" ")[0];
        return name === "Lost" ? [] : [result(name, "Jane Austen", name.toLowerCase())];
      },
    });
    return { outcomes, saved: save.mock.calls.map((call) => call[0]) };
  };

  it("leaves covers alone unless asked, and goes on after a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await run(false)).toEqual({
      outcomes: ["Emma kept", "Persuasion added", "Lost missing", "Broken failed"],
      saved: ["persuasion", "broken"],
    });
    expect((await run(true)).outcomes[0]).toBe("Emma added");
  });
});

describe("largeCover", () => {
  it("asks for the large picture and only changes Open Library addresses", () => {
    expect(largeCover("https://covers.openlibrary.org/b/id/12-M.jpg")).toBe(
      "https://covers.openlibrary.org/b/id/12-L.jpg?default=false"
    );
    expect(largeCover("http://example.org/a-M.jpg")).toBe("https://example.org/a-M.jpg");
  });
});

describe("applyFound", () => {
  it("keeps what the catalog does not know", () => {
    const current = { name: "Emma", publisher: "Penguin", description: "A comedy." };
    expect(
      applyFound(current, { name: "Emma!", publisher: "", description: undefined, cover: "c" })
    ).toEqual({ name: "Emma!", publisher: "Penguin", description: "A comedy." });
  });
});

describe("record details form", () => {
  it("keeps values it does not change", () => {
    const record = { title: "Emma", author: "Jane Austen", year: "1815", pages: 474, isbn: "9780141439518", cover: "c", publisher: "P" };
    expect(recordPatch(recordToForm(record))).toEqual(record);
  });
  it("removes emptied fields and cleans numbers", () => {
    const form = { ...recordToForm({ title: " Emma " }), pages: "474 p.", isbn: "0-14-143951-3", year: " " };
    expect(recordPatch(form)).toEqual({
      title: "Emma", author: "", year: undefined, publisher: undefined,
      pages: 474, isbn: "0141439513", cover: undefined,
    });
  });
});
