import { describe, expect, it } from "vitest";
import { getNoteDate, getNotePlace } from "./place";

const place = (cfi: string) => getNotePlace({ cfi, chapter: "One" });

describe("the place of a note", () => {
  it("takes stored places as they are", () => {
    const stored = { text: "a", percentage: "0.2" };
    expect(place(JSON.stringify(stored))).toEqual(stored);
  });
  it("keeps a bare place", () => {
    for (const cfi of ["epubcfi(/6/4)", "12", ""])
      expect(place(cfi)).toEqual({ cfi, chapterTitle: "One" });
  });
  it("finds the page of an old PDF place", () => {
    expect(place('{"fingerprint":"f","page":3}')).toEqual({
      fingerprint: "f",
      page: 3,
      chapterDocIndex: "2",
      chapterHref: "title2",
    });
  });
  it("has no date for a key that isn't a time", () => {
    expect(getNoteDate("1710000000000")).toContain("2024");
    expect(getNoteDate("abc")).toBe("");
    expect(getNoteDate("")).toBe("");
  });
});
