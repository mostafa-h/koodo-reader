/**
 * The "chapter magnifier" progress bar: the whole book as one bar, split
 * into chapters, where the chapter being read is drawn wider so that its
 * own progress can be seen (and dragged) as well as the book's.
 *
 * Positions on the bar (x, 0–1) and in the book (fraction, 0–1) are both
 * piecewise linear, so one maps to the other exactly.
 */

/** A chapter's place in the book, as fractions of the whole. */
export interface Segment {
  /** The section index (reflowable books) or chapter number (PDFs). */
  index: number;
  start: number;
  size: number;
}

/** A segment as drawn: its place on the bar. */
export interface DrawnSegment extends Segment {
  left: number;
  width: number;
}

/**
 * Chapters of a reflowable book from its sections, the way foliate-js
 * counts progress: by size, leaving out non-linear and empty sections.
 */
export const sectionSegments = (
  sections: { size?: number; linear?: string }[]
): Segment[] => {
  const sizes = sections.map((s) =>
    s.linear !== "no" && (s.size ?? 0) > 0 ? (s.size as number) : 0
  );
  const total = sizes.reduce((a, b) => a + b, 0);
  if (!total) return [];
  const out: Segment[] = [];
  let sum = 0;
  sizes.forEach((size, index) => {
    if (size > 0) out.push({ index, start: sum / total, size: size / total });
    sum += size;
  });
  return out;
};

/**
 * Chapters of a fixed-layout book (PDF, comic) from the first page of each
 * chapter. Pages before the first chapter count as a chapter of their own.
 */
export const pageSegments = (firstPages: number[], pageCount: number) => {
  if (pageCount < 1) return [] as Segment[];
  const starts = Array.from(
    new Set(
      firstPages
        .filter((p) => Number.isInteger(p) && p >= 0 && p < pageCount)
        .concat(0)
    )
  ).sort((a, b) => a - b);
  return starts.map((page, i) => {
    const end = starts[i + 1] ?? pageCount;
    return {
      index: i,
      start: page / pageCount,
      size: (end - page) / pageCount,
    };
  });
};

/** The segment a fraction of the book falls in. */
export const segmentAt = <T extends Segment>(segments: T[], fraction: number) =>
  segments.find(
    (s, i) => fraction < s.start + s.size || i === segments.length - 1
  ) ?? null;

/**
 * Lays the segments out on the bar, with `current` at least `minShare` of
 * its width (when there is more than one chapter) and the others shrunk to
 * fit, in proportion.
 */
export const magnify = (
  segments: Segment[],
  current: Segment | null,
  minShare = 0.25
): DrawnSegment[] => {
  const share = current?.size ?? 0;
  const wide = segments.length > 1 && current && share < minShare;
  const others = 1 - share;
  const k = wide && others > 0 ? (1 - minShare) / others : 1;
  let left = 0;
  return segments.map((s) => {
    const width = wide ? (s === current ? minShare : s.size * k) : s.size;
    const drawn = { ...s, left, width };
    left += width;
    return drawn;
  });
};

/** Where a fraction of the book is on the bar. */
export const fractionToX = (drawn: DrawnSegment[], fraction: number) => {
  const s = segmentAt(drawn, fraction);
  if (!s) return fraction;
  const within = s.size > 0 ? (fraction - s.start) / s.size : 0;
  return s.left + Math.min(1, Math.max(0, within)) * s.width;
};

/** The fraction of the book at a place on the bar. */
export const xToFraction = (drawn: DrawnSegment[], x: number) => {
  const s =
    drawn.find((d, i) => x < d.left + d.width || i === drawn.length - 1) ??
    null;
  if (!s) return x;
  const within = s.width > 0 ? (x - s.left) / s.width : 0;
  return s.start + Math.min(1, Math.max(0, within)) * s.size;
};

/** How far into its chapter a fraction of the book is (0–1). */
export const chapterFraction = (segment: Segment | null, fraction: number) =>
  segment && segment.size > 0
    ? Math.min(1, Math.max(0, (fraction - segment.start) / segment.size))
    : 0;
