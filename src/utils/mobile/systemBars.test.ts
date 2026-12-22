import { describe, expect, it } from "vitest";
import { isDarkColor, parseColor } from "./systemBars";

describe("system bar colours", () => {
  it("reads the colour formats the reading themes use", () => {
    expect(parseColor("rgba(251, 248, 242, 1)")).toEqual([251, 248, 242]);
    expect(parseColor("rgb(44 47 49 / 50%)")).toEqual([44, 47, 49]);
    expect(parseColor("#1f1c18")).toEqual([31, 28, 24]);
    expect(parseColor("#fff")).toEqual([255, 255, 255]);
  });
  it("ignores what it cannot read", () => {
    for (const color of ["", "red", "rgb(1,2)", "rgb(300,0,0)", "var(--x)"])
      expect(parseColor(color)).toBeNull();
  });
  it("tells dark from light", () => {
    expect(isDarkColor([44, 47, 49])).toBe(true);
    expect(isDarkColor([251, 248, 242])).toBe(false);
  });
});
