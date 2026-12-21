import { describe, expect, it } from "vitest";
import {
  chapterFraction,
  fractionToX,
  magnify,
  pageSegments,
  sectionSegments,
  segmentAt,
  xToFraction,
} from "./progressMap";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 9);

describe("sectionSegments", () => {
  it("measures chapters by size and skips non-linear and empty sections", () => {
    const segs = sectionSegments([
      { size: 100 },
      { size: 0 },
      { size: 300, linear: "no" },
      { size: 300 },
      { size: 600 },
    ]);
    expect(segs.map((s) => s.index)).toEqual([0, 3, 4]);
    close(segs[0].start, 0);
    close(segs[0].size, 0.1);
    close(segs[1].start, 0.1);
    close(segs[2].start, 0.4);
    close(segs[2].size, 0.6);
  });
  it("gives nothing for a book without sizes", () => {
    expect(sectionSegments([{}, { size: 0 }])).toEqual([]);
  });
});

describe("pageSegments", () => {
  it("splits pages at chapter starts, with the pages before the first as one", () => {
    const segs = pageSegments([3, 7, 7, 99, -1], 10);
    expect(segs.map((s) => [s.start * 10, s.size * 10])).toEqual([
      [0, 3],
      [3, 4],
      [7, 3],
    ]);
  });
  it("is one chapter without a contents list", () => {
    expect(pageSegments([], 5)).toEqual([{ index: 0, start: 0, size: 1 }]);
  });
});

describe("magnify", () => {
  const segs = sectionSegments([
    { size: 10 },
    { size: 10 },
    { size: 60 },
    { size: 20 },
  ]);
  it("draws the current chapter at least a quarter of the bar", () => {
    const drawn = magnify(segs, segs[1]);
    close(drawn[1].width, 0.25);
    close(
      drawn.reduce((n, d) => n + d.width, 0),
      1
    );
    // The others keep their proportions.
    close(drawn[2].width / drawn[3].width, 3);
    close(drawn[3].left + drawn[3].width, 1);
  });
  it("leaves large chapters and single-chapter books as they are", () => {
    const drawn = magnify(segs, segs[2]);
    drawn.forEach((d, i) => close(d.width, segs[i].size));
    const one = sectionSegments([{ size: 5 }]);
    close(magnify(one, one[0])[0].width, 1);
  });
  it("maps book fractions to the bar and back", () => {
    const drawn = magnify(segs, segs[1]);
    for (const f of [0, 0.05, 0.1, 0.15, 0.2, 0.5, 0.79, 0.8, 0.95, 1]) {
      close(xToFraction(drawn, fractionToX(drawn, f)), f);
    }
    // Half-way through the current chapter is half-way across its segment.
    close(fractionToX(drawn, 0.15), drawn[1].left + 0.125);
  });
});

describe("segmentAt and chapterFraction", () => {
  const segs = sectionSegments([{ size: 1 }, { size: 3 }]);
  it("finds the chapter of a fraction, the last one at the end", () => {
    expect(segmentAt(segs, 0.1)?.index).toBe(0);
    expect(segmentAt(segs, 0.25)?.index).toBe(1);
    expect(segmentAt(segs, 1)?.index).toBe(1);
  });
  it("says how far into the chapter it is", () => {
    close(chapterFraction(segs[1], 0.625), 0.5);
    close(chapterFraction(segs[1], 0.1), 0);
    close(chapterFraction(null, 0.5), 0);
  });
});
