/**
 * The shape of a page that is rolled up from its lower right corner, as if
 * round a pipe that moves to the left. `rolled` says how much of the page has
 * passed over the pipe: 0 is a flat page, `rollLength` one that is gone.
 */
export type Point = [number, number];

const MAX_TILT = 0.42;
/** Points on each edge, so that the edges bend round the pipe. */
const STEPS = 28;

const pipeRadius = (width: number) => Math.max(22, Math.min(64, width * 0.085));

export const rollLength = (width: number) => width + pipeRadius(width);

export interface CurlShape {
  /** What is left of the page. */
  page: Point[];
  /** The back of the page, as it shows. */
  back: Point[];
  /** The page below, right of the pipe. */
  below: Point[];
  /** The line across which light and shadow run, at the page's middle. */
  axis: { from: Point; normal: Point; radius: number; tail: number };
}

/** The part of a shape where `side(point)` is not negative. */
const cut = (shape: Point[], side: (p: Point) => number): Point[] =>
  shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length];
    const [sa, sb] = [side(a), side(b)];
    const out: Point[] = sa >= 0 ? [a] : [];
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  });

export const curlShape = (
  width: number,
  height: number,
  rolled: number
): CurlShape => {
  const length = rollLength(width);
  const amount = Math.max(0, Math.min(length, rolled));
  const radius = Math.max(0.01, Math.min(pipeRadius(width), amount / 3.6));
  // The page is taken at its corner, and straightens as it goes.
  const tilt = MAX_TILT * (1 - amount / length);
  const normal: Point = [Math.cos(tilt), Math.sin(tilt)];
  const line = width * normal[0] + height * normal[1] - amount;
  const past = ([x, y]: Point) => x * normal[0] + y * normal[1] - line;

  const sheet: Point[] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const lifted = cut(sheet, (p) => past(p) - (Math.PI / 2) * radius);
  const back = lifted.flatMap((a, i) => {
    const b = lifted[(i + 1) % lifted.length];
    return Array.from({ length: STEPS }, (_, step): Point => {
      const t = step / STEPS;
      const p: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const q = past(p);
      const at =
        q < Math.PI * radius
          ? radius * Math.sin(q / radius)
          : Math.PI * radius - q;
      return [p[0] + normal[0] * (at - q), p[1] + normal[1] * (at - q)];
    });
  });
  const middle = past([width / 2, height / 2]);
  return {
    page: cut(sheet, (p) => radius - past(p)),
    back,
    below: cut(sheet, (p) => past(p) - radius),
    axis: {
      from: [width / 2 - normal[0] * middle, height / 2 - normal[1] * middle],
      normal,
      radius,
      tail: Math.max(radius, amount - Math.PI * radius),
    },
  };
};
