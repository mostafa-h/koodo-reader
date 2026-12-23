import { describe, expect, it } from "vitest";
import { clampToStep } from "./clampToStep";
import { MARKS, markFamily, marksFor, textMarkCSS } from "./textMarks";

describe("clampToStep", () => {
  it("keeps to the steps without rounding noise", () => {
    expect(clampToStep(1.5 + 0.05, 1, 3, 0.05)).toBe(1.55);
    expect(clampToStep(18.4, 13, 80, 1)).toBe(18);
  });
  it("stays inside the range", () => {
    expect(clampToStep(5, 13, 80, 1)).toBe(13);
    expect(clampToStep(500, 13, 80, 1)).toBe(80);
  });
});

describe("text marks", () => {
  it("offers no letter changes in PDFs", () => {
    expect(marksFor(true)).toEqual([
      "background",
      "underline",
      "wavy",
      "strikethrough",
    ]);
  });
  it("lets one underline replace the other", () => {
    expect(markFamily("wavy")).toBe(markFamily("underline"));
    expect(markFamily("bold")).toBe("bold");
  });
  it("has CSS for every text color, with and without bold", () => {
    for (const [color] of MARKS.color.colors)
      expect(textMarkCSS.split(`color: ${color};`)).toHaveLength(3);
  });
});
