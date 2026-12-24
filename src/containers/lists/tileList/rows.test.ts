import { describe, expect, it } from "vitest";
import { findRow, getGrid, getPlace, getRange, getRowStarts } from "./rows";

const grid = (columns: number, guess = 100) => ({ columns, guess, width: "" });
const none = () => undefined;

describe("rows of tiles", () => {
  it("fits as many tiles as there is room for", () => {
    expect(getGrid("card", 982, 1, false).columns).toBe(6);
    expect(getGrid("card", 982, 1.5, false).columns).toBe(4);
    expect(getGrid("card", 100, 2, false).columns).toBe(1);
    expect(getGrid("card", 374, 2, true).columns).toBe(3);
    expect(getGrid("card", 620, 1, true).columns).toBe(5);
    expect(getGrid("cover", 982, 1, false).columns).toBe(2);
    expect(getGrid("cover", 664, 1, false)).toMatchObject({
      columns: 1,
      width: "100%",
    });
    expect(getGrid("list", 982, 2, false).columns).toBe(1);
  });

  it("takes the height of the highest tile of a row", () => {
    const heights = [90, 130, 110, undefined, 95];
    expect(getRowStarts(5, grid(2), (i) => heights[i])).toEqual([
      0, 130, 240, 335,
    ]);
    expect(getRowStarts(0, grid(2), none)).toEqual([0]);
  });

  it("finds the row at a place", () => {
    const starts = [0, 100, 250, 300];
    expect(
      [-5, 0, 99, 100, 249, 250, 299, 300, 9999].map((top) =>
        findRow(starts, top)
      )
    ).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 2]);
    expect(findRow([0], 50)).toBe(0);
  });

  it("draws the rows in sight and a few more", () => {
    const starts = getRowStarts(100, grid(1), none);
    expect(getRange(starts, 0, 500)).toEqual({ first: 0, end: 8 });
    expect(getRange(starts, 5000, 500)).toEqual({ first: 48, end: 58 });
    expect(getRange(starts, 9500, 500)).toEqual({ first: 93, end: 100 });
    expect(getRange([0], 0, 500)).toEqual({ first: 0, end: 0 });
  });

  it("keeps the tile at the top when rows change", () => {
    const starts = getRowStarts(100, grid(4), none);
    expect(getPlace(starts, grid(4), { index: 30, offset: 20 })).toBe(720);
    expect(getPlace(starts, grid(4), { index: 30, offset: 500 })).toBe(799);
    expect(getPlace(starts, grid(4), { index: 999, offset: 0 })).toBe(2400);
    expect(getPlace([0], grid(4), { index: 3, offset: 9 })).toBe(0);
  });
});
