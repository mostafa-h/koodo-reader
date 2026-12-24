import { describe, expect, it } from "vitest";
import { clampMenuPosition, isHeadingTo, placeSubmenu } from "./menuPosition";

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});
const wide = { width: 1000, height: 600 };
const phone = { width: 390, height: 700 };

describe("menus", () => {
  it("stay in the window", () => {
    expect(clampMenuPosition(100, 100, 200, 300, wide)).toEqual({
      left: 100,
      top: 100,
    });
    expect(clampMenuPosition(990, 590, 200, 300, wide)).toEqual({
      left: 792,
      top: 292,
    });
    expect(clampMenuPosition(50, 50, 2000, 900, wide)).toEqual({
      left: 8,
      top: 8,
    });
  });

  it("open their submenus at the side that has room", () => {
    const place = (left: number, viewport = wide, top = 200, isLeft = false) =>
      placeSubmenu(
        box(left, 100, 200, 370),
        box(left, top, 200, 36),
        200,
        230,
        isLeft,
        viewport
      );
    expect(place(100)).toEqual({ left: 296, top: 200 });
    expect(place(700)).toEqual({ left: 504, top: 200 });
    // The next one goes on in the same direction.
    expect(place(400, wide, 200, true).left).toBe(204);
    expect(place(100, wide, 200, true).left).toBe(296);
    // Level with its item, unless it would leave the window.
    expect(place(100, wide, 430).top).toBe(362);
    // Over the menu; the item stays in sight.
    expect(place(100, phone)).toEqual({ left: 116, top: 236 });
    expect(place(100, phone, 480)).toEqual({ left: 116, top: 250 });
  });
});

describe("the way to a submenu", () => {
  const submenu = box(300, 100, 200, 200);
  const from = { x: 200, y: 200 };

  it("may be slanted", () => {
    expect(isHeadingTo(submenu, from, { x: 250, y: 240 })).toBe(true);
    expect(isHeadingTo(submenu, from, { x: 250, y: 160 })).toBe(true);
  });

  it("isn't straight down, back, or beside it", () => {
    expect(isHeadingTo(submenu, from, { x: 200, y: 230 })).toBe(false);
    expect(isHeadingTo(submenu, from, { x: 190, y: 200 })).toBe(false);
    expect(isHeadingTo(submenu, from, { x: 210, y: 240 })).toBe(false);
  });

  it("can lead to the left", () => {
    const left = box(0, 100, 150, 200);
    expect(isHeadingTo(left, from, { x: 180, y: 210 })).toBe(true);
    expect(isHeadingTo(left, from, { x: 210, y: 210 })).toBe(false);
  });
});
