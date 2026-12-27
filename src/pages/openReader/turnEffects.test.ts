import { describe, expect, it } from "vitest";
import { mixed, TURN_EFFECTS, type TurnScene } from "./turnEffects";

const scene = (more: Partial<TurnScene> = {}): TurnScene => ({
  width: 400,
  height: 600,
  isForward: true,
  isMirrored: false,
  isFromTop: false,
  paper: "#fff",
  words: { old: [], new: [] },
  ...more,
});

describe("page turns", () => {
  it("go forward and back the same way", () => {
    for (const effect of [TURN_EFFECTS.cover, TURN_EFFECTS.slide]) {
      const there = effect.look(0.25, scene());
      const back = effect.look(0.75, scene({ isForward: false }));
      expect(there).toEqual({ old: back.new, new: back.old });
    }
  });

  it("move the other way in books from right to left", () => {
    const { slide } = TURN_EFFECTS;
    expect(slide.look(0.5, scene()).new).toContain("(200.0px)");
    expect(slide.look(0.5, scene({ isMirrored: true })).new).toContain(
      "(-200.0px)"
    );
  });

  it("never show two texts over each other when they fade", () => {
    const opacity = (css: string) => Number(/opacity: ([\d.]+)/.exec(css)?.[1]);
    for (const name of ["fade", "words", "randomWords"] as const)
      for (let t = 0; t <= 1; t += 0.1) {
        const look = TURN_EFFECTS[name].look(t, scene());
        expect(Math.min(opacity(look.old), opacity(look.new))).toBe(0);
      }
  });

  it("mix all words", () => {
    const order = mixed(50);
    expect([...order].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 50 }, (_, i) => i / 49)
    );
    expect(order).not.toEqual([...order].sort((a, b) => a - b));
    expect(mixed(0)).toEqual([]);
  });
});
