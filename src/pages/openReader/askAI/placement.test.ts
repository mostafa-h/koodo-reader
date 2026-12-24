import { describe, expect, it } from "vitest";
import {
  FIRST_PLACE,
  moveBy,
  readNumbers,
  resizeBy,
  toPlace,
  toRect,
} from "./placement";

const area = { top: 36, width: 1000, height: 800 };

describe("Ask AI's window", () => {
  it("keeps its place when it is stored and read again", () => {
    const rect = { left: 120, top: 200, width: 400, height: 300 };
    const again = toRect(rect, toPlace(rect, area), area);
    expect(Object.values(again).map(Math.round)).toEqual([400, 300, 120, 200]);
  });

  it("is only shown smaller and moved when it doesn't fit", () => {
    expect(
      toRect({ width: 3000, height: 2000 }, { left: 99, bottom: 95 }, area)
    ).toEqual({ left: 0, top: 36, width: 1000, height: 764 });
  });

  it("stays below the title bar and inside the window", () => {
    const rect = { left: 10, top: 50, width: 400, height: 300 };
    expect(moveBy(rect, -500, -500, area)).toMatchObject({ left: 0, top: 36 });
    expect(moveBy(rect, 5000, 5000, area)).toMatchObject({
      left: 600,
      top: 500,
    });
  });

  it("changes its size at the upper right corner", () => {
    const rect = { left: 100, top: 300, width: 400, height: 300 };
    expect(resizeBy(rect, 50, -30, area)).toEqual({
      left: 100,
      top: 270,
      width: 450,
      height: 330,
    });
    expect(resizeBy(rect, -999, 999, area)).toMatchObject({
      left: 100,
      top: 400,
      width: 300,
      height: 200,
    });
    expect(resizeBy(rect, 9999, -9999, area)).toMatchObject({
      top: 36,
      width: 900,
    });
  });

  it("uses the first place when what is stored is damaged", () => {
    for (const stored of [undefined, "", "{", "null", '{"left":5}'])
      expect(readNumbers(stored, FIRST_PLACE)).toBe(FIRST_PLACE);
    expect(readNumbers('{"left":5,"bottom":6}', FIRST_PLACE)).toEqual({
      left: 5,
      bottom: 6,
    });
  });
});
