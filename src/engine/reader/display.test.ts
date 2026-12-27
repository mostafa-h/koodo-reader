import { describe, expect, it, vi } from "vitest";
import {
  DISPLAY_KEYS,
  loadDisplay,
  MoveWatcher,
  tapSide,
  WheelPager,
} from "./display";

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
      pageTurn: "none",
      keepAwake: true,
    });
  });

  it("turns pages in the chosen way, or in the device's usual one", () => {
    const turn = (stored: Record<string, string>) =>
      loadDisplay((k) => stored[k], "curl").pageTurn;
    expect(turn({})).toBe("curl");
    expect(turn({ [DISPLAY_KEYS.pageTurn]: "words" })).toBe("words");
    expect(turn({ [DISPLAY_KEYS.pageTurn]: "x" })).toBe("curl");
    // The switch that came before.
    expect(turn({ openReaderPageCurl: "no" })).toBe("none");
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

describe("MoveWatcher", () => {
  const setup = () => {
    const handlers: Record<string, (e: any) => void> = {};
    const onMove = vi.fn();
    new MoveWatcher(onMove).watch({
      addEventListener: (type: string, fn: any) => (handlers[type] = fn),
    } as any);
    const at = (screenX: number, screenY = 0) => ({ screenX, screenY });
    return { handlers, onMove, at };
  };
  it("ignores mouse events without movement", () => {
    const { handlers, onMove, at } = setup();
    handlers.pointermove({ pointerType: "mouse", ...at(5) });
    handlers.pointermove({ pointerType: "mouse", ...at(5) });
    expect(onMove).toHaveBeenCalledTimes(1);
  });
  it("counts a drag but not a tap", () => {
    const { handlers, onMove, at } = setup();
    handlers.touchstart({ touches: [at(5)] });
    handlers.pointermove({ pointerType: "touch", ...at(9) });
    handlers.touchmove({ touches: [at(9)] });
    expect(onMove).not.toHaveBeenCalled();
    handlers.touchmove({ touches: [at(30)] });
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

describe("tapSide", () => {
  it("splits the page in thirds", () => {
    const page = { left: 100, width: 300 };
    expect(tapSide(110, page)).toBe("left");
    expect(tapSide(250, page)).toBe(null);
    expect(tapSide(390, page)).toBe("right");
  });
});
