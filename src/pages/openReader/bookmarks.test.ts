import { describe, expect, it } from "vitest";
import {
  bookmarkLabel,
  bookmarkRecord,
  bookmarkStart,
  makeBookmark,
} from "./bookmarks";
import { legacySignature } from "../../engine/reader/position";

describe("bookmark records", () => {
  it("reads the old reader's JSON record and bare CFIs", () => {
    expect(
      bookmarkRecord({ cfi: '{"chapterDocIndex":"3","text":"Hi"}' })
    ).toEqual({
      chapterDocIndex: "3",
      text: "Hi",
    });
    expect(bookmarkRecord({ cfi: "epubcfi(/6/4!/4/2)" })).toEqual({
      cfi: "epubcfi(/6/4!/4/2)",
    });
  });

  it("opens at the new reader's CFI when the record is its own", () => {
    const record: any = { chapterDocIndex: "2", text: "Call me", count: "0" };
    record.open = {
      cfi: "epubcfi(/6/6!/4/2)",
      fraction: 0.1,
      updatedAt: 1,
      sig: legacySignature(record),
    };
    const bm = makeBookmark(
      "b1",
      record,
      "  Call me\n Ishmael.  ",
      "Chapter 1"
    );
    expect(bm.label).toBe("Call me Ishmael.");
    expect(bm.chapter).toBe("Chapter 1");
    expect(bookmarkStart(bm)).toEqual({
      kind: "cfi",
      cfi: "epubcfi(/6/6!/4/2)",
    });
    // The old reader's own bookmark opens by its fields.
    expect(
      bookmarkStart({
        cfi: JSON.stringify({
          chapterDocIndex: "2",
          text: "Call me",
          count: "0",
        }),
      }).kind
    ).toBe("legacy");
  });

  it("keeps labels short", () => {
    expect(bookmarkLabel("a ".repeat(300)).length).toBe(200);
  });
});
