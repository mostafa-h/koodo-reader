import { describe, expect, it } from "vitest";
import { findPageStarts } from "./htmlToPdf";

describe("page breaks", () => {
  it("fall between entries", () => {
    const entries: [number, number][] = [
      [0, 40],
      [50, 90],
      [95, 130],
    ];
    expect(findPageStarts(130, 100, entries, entries)).toEqual([0, 95]);
  });

  it("fall between lines in an entry longer than a page", () => {
    const lines: [number, number][] = Array.from({ length: 30 }, (_, i) => [
      i * 9,
      i * 9 + 9,
    ]);
    expect(findPageStarts(270, 100, [[0, 270]], lines)).toEqual([0, 99, 198]);
  });

  it("don't take an entry that starts the page for one that is cut", () => {
    const lines: [number, number][] = [
      [30.4, 99],
      [99, 160],
    ];
    expect(
      findPageStarts(300, 100, [[0, 30], [30.4, 300]], lines)
    ).toEqual([0, 30, 99, 199]);
  });

  it("always go on", () => {
    expect(findPageStarts(250, 100, [], [[0, 250]])).toEqual([0, 100, 200]);
  });
});
