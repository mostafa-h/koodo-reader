import { describe, expect, it } from "vitest";
import { curlShape, rollLength } from "./curlShape";

const [W, H] = [390, 660];
const area = (shape: [number, number][]) =>
  Math.abs(
    shape.reduce((sum, [x, y], i) => {
      const [nx, ny] = shape[(i + 1) % shape.length];
      return sum + x * ny - nx * y;
    }, 0)
  ) / 2;

describe("curlShape", () => {
  it("starts with the whole page and ends without it", () => {
    expect(area(curlShape(W, H, 0).page)).toBeCloseTo(W * H, -1);
    expect(area(curlShape(W, H, rollLength(W)).page)).toBeLessThan(1);
    expect(area(curlShape(W, H, rollLength(W)).below)).toBeCloseTo(W * H, -1);
  });

  it("only ever takes more of the page away", () => {
    let last = Infinity;
    for (let part = 0; part <= 1; part += 0.05) {
      const now = area(curlShape(W, H, part * rollLength(W)).page);
      expect(now).toBeLessThanOrEqual(last + 0.01);
      last = now;
    }
  });

  it("begins at the lower right corner", () => {
    const { below, page } = curlShape(W, H, 60);
    expect(below.every(([x, y]) => x > W / 2 && y > H / 2)).toBe(true);
    expect(page).toContainEqual([W, 0]);
    expect(page).not.toContainEqual([W, H]);
  });
});
