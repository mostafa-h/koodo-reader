import { describe, expect, it } from "vitest";
import { DISPLAY_KEYS, loadDisplay, WheelPager } from "./display";

describe("loadDisplay", () => {
  it("shows everything by default", () => {
    expect(loadDisplay(() => null)).toEqual({
      showTitle: true,
      showPages: true,
      showTimeLeft: true,
      showNavButtons: true,
      progress: "both",
      buttons: "always",
      focus: false,
    });
  });

  it("reads stored values and ignores unknown ones", () => {
    const stored: Record<string, string> = {
      [DISPLAY_KEYS.showTitle]: "no",
      [DISPLAY_KEYS.progress]: "chapter",
      [DISPLAY_KEYS.buttons]: "auto",
      [DISPLAY_KEYS.focus]: "yes",
      [DISPLAY_KEYS.showPages]: "maybe",
    };
    const d = loadDisplay((k) => stored[k]);
    expect(d.showTitle).toBe(false);
    expect(d.showPages).toBe(true);
    expect(d.progress).toBe("chapter");
    expect(d.buttons).toBe("auto");
    expect(d.focus).toBe(true);
    expect(
      loadDisplay((k) => (k === DISPLAY_KEYS.progress ? "x" : null)).progress
    ).toBe("both");
  });
});

describe("WheelPager", () => {
  it("turns once per mouse wheel notch", () => {
    const p = new WheelPager();
    expect(p.push(0, 100, 0, 0)).toBe(1);
    expect(p.push(0, 100, 0, 100)).toBe(0);
    expect(p.push(0, -100, 0, 600)).toBe(-1);
  });

  it("adds small deltas up and counts lines", () => {
    const p = new WheelPager();
    expect(p.push(0, 20, 0, 0)).toBe(0);
    expect(p.push(0, 25, 0, 20)).toBe(1);
    expect(new WheelPager().push(0, 3, 1, 0)).toBe(1);
  });

  it("turns once for a trackpad swipe and its slowing tail", () => {
    const p = new WheelPager();
    let turns = 0;
    let t = 0;
    for (const d of [30, 60, 80, 60, 40, 25, 14, 10, 8, 6, 4, 3, 2, 1, 1]) {
      turns += Math.abs(p.push(0, d, 0, t));
      t += 60;
    }
    expect(turns).toBe(1);
  });

  it("uses horizontal scrolling too", () => {
    expect(new WheelPager().push(-80, 5, 0, 0)).toBe(-1);
  });
});
