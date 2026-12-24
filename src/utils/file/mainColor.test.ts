import { describe, expect, it } from "vitest";
import { findMainColor, readableTextColor } from "./mainColor";

const pixels = (...parts: [count: number, ...rgba: number[]][]) =>
  parts.flatMap(([count, r, g, b, a = 255]) =>
    Array.from({ length: count }, () => [r, g, b, a]).flat()
  );

describe("main colour", () => {
  it("is exactly the flat colour that covers most", () => {
    expect(
      findMainColor(pixels([25, 224, 192, 128], [70, 32, 48, 64], [5, 34, 50, 66]))
    ).toEqual([32, 48, 64]);
  });

  it("counts shades of a colour together", () => {
    // No single red is as common as the blue.
    expect(
      findMainColor(
        pixels([4, 200, 10, 10], [4, 204, 10, 10], [4, 208, 10, 10], [6, 0, 0, 255])
      )
    ).toEqual([204, 10, 10]);
  });

  it("ignores transparent pixels", () => {
    expect(
      findMainColor(pixels([90, 0, 0, 0, 0], [90, 9, 9, 9, 20], [10, 250, 0, 0]))
    ).toEqual([250, 0, 0]);
    expect(findMainColor(pixels([9, 0, 0, 0, 0]))).toBeNull();
    expect(findMainColor([])).toBeNull();
  });
});

describe("text colour", () => {
  it("is the one that reads better", () => {
    expect(readableTextColor([255, 255, 255])).toBe("#000000");
    expect(readableTextColor([0, 0, 0])).toBe("#ffffff");
    expect(readableTextColor([32, 48, 64])).toBe("#ffffff");
    // The greys on both sides of the point where they are equal.
    expect(readableTextColor([118, 118, 118])).toBe("#000000");
    expect(readableTextColor([117, 117, 117])).toBe("#ffffff");
  });
});
