import { describe, expect, it } from "vitest";
import { readCsv, writeCsv } from "./csv";

describe("CSV", () => {
  it("brings back every text as it was", () => {
    const rows = [
      '"Hi" and bye',
      'He said "yes"',
      "a, b",
      "two\nlines",
      "two\r\nlines",
      '"',
      '""',
      " spaces ",
      "书 é",
      "",
    ].map((text, i) => ({ key: String(i), text, last: "x" }));
    expect(readCsv(writeCsv(rows))).toEqual(rows);
  });

  it("has a column for every field, also when the first row lacks it", () => {
    expect(writeCsv([{ a: 1 }, { a: 2, b: null }])).toBe("\ufeffa,b\n1,\n2,");
  });

  it("reads files saved by a spreadsheet", () => {
    expect(readCsv('\ufeffkey, text\r\n1,"a"\r\n\r\n2\r\n')).toEqual([
      { key: "1", text: "a" },
      { key: "2", text: "" },
    ]);
    expect(readCsv("")).toEqual([]);
  });
});
