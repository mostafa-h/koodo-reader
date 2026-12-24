import { describe, expect, it, vi } from "vitest";

vi.mock("../storage/databaseService", () => ({ default: {} }));
vi.mock("../ui/dialogs", () => ({ vexComfirmAsync: vi.fn() }));
vi.mock("./pickFiles", () => ({ pickFiles: vi.fn() }));
vi.mock("../../i18n", () => ({ default: { t: (text: string) => text } }));

import { readRows, toRecord } from "./import";

describe("importing notes", () => {
  it("refuses a file when one row has no key or no content", () => {
    expect(readRows("a.json", '[{"key":"1","text":"a"}]')).toHaveLength(1);
    for (const text of [
      '[{"key":"1","text":"a"},{"text":"b"}]',
      '[{"key":"1","text":"a"},{"key":"2"}]',
      "[null]",
      "5",
    ])
      expect(readRows("a.json", text)).toBeNull();
    expect(readRows("A.CSV", "key,text\n1,a")).toHaveLength(1);
    expect(readRows("a.csv", "text\na")).toBeNull();
  });

  it("never stores a highlight as a note, or fields that aren't ours", () => {
    const record: any = toRecord(
      { key: 1, text: "t", notes: "n", other: "x", cfi: { a: 1 } },
      "highlight",
      "b"
    );
    expect(record.notes).toBe("");
    expect(record).not.toHaveProperty("other");
    expect(record.cfi).toBe('{"a":1}');
  });

  it("takes today for dates that don't exist", () => {
    const today = new Date().getFullYear();
    for (const date of ["2024-13-01", "soon", null, { year: 0 }, 5])
      expect(toRecord({ key: 1, date }, "note", "b").date.year).toBe(today);
    expect(toRecord({ key: 1, date: "2024-2-3T1" }, "note", "b").date).toEqual({
      year: 2024,
      month: 2,
      day: 3,
    });
  });
});
