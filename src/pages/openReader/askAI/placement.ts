/** Where Ask AI's window is: always inside the app's own. */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}
/** The app's window; `top` is the lower edge of its title bar. */
export interface Area {
  top: number;
  width: number;
  height: number;
}
/** As stored: the middle and the lower edge, in % of the window. */
export interface Place {
  left: number;
  bottom: number;
}
/** As stored, in px. */
export interface Size {
  width: number;
  height: number;
}

export const FIRST_SIZE: Size = { width: 500, height: 400 };
export const FIRST_PLACE: Place = { left: 50, bottom: 3 };
const SMALLEST: Size = { width: 300, height: 200 };

/** The lower limit counts more, in case the two cross. */
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

const keepInside = (rect: Rect, area: Area): Rect => {
  const width = Math.min(rect.width, area.width);
  const height = Math.min(rect.height, area.height - area.top);
  return {
    width,
    height,
    left: clamp(rect.left, 0, area.width - width),
    top: clamp(rect.top, area.top, area.height - height),
  };
};

export const toRect = (size: Size, place: Place, area: Area): Rect => {
  const width = clamp(size.width, SMALLEST.width, area.width);
  const height = clamp(
    size.height,
    SMALLEST.height,
    area.height - area.top
  );
  return keepInside(
    {
      width,
      height,
      left: (area.width * place.left) / 100 - width / 2,
      top: area.height * (1 - place.bottom / 100) - height,
    },
    area
  );
};

export const toPlace = (rect: Rect, area: Area): Place => ({
  left: ((rect.left + rect.width / 2) / area.width) * 100,
  bottom: ((area.height - rect.top - rect.height) / area.height) * 100,
});

export const moveBy = (rect: Rect, x: number, y: number, area: Area): Rect =>
  keepInside({ ...rect, left: rect.left + x, top: rect.top + y }, area);

/** Drags the upper right corner; the left and lower edges stay. */
export const resizeBy = (
  rect: Rect,
  x: number,
  y: number,
  area: Area
): Rect => {
  const bottom = rect.top + rect.height;
  const width = clamp(
    rect.width + x,
    SMALLEST.width,
    area.width - rect.left
  );
  const height = clamp(rect.height - y, SMALLEST.height, bottom - area.top);
  return keepInside(
    { left: rect.left, top: bottom - height, width, height },
    area
  );
};

/** What is stored, or the fallback when it can't be used. */
export const readNumbers = <T extends object>(
  stored: string | undefined,
  fallback: T
): T => {
  try {
    const value = JSON.parse(stored || "null");
    const isUsable = Object.keys(fallback).every((name) =>
      Number.isFinite(value?.[name])
    );
    return isUsable ? value : fallback;
  } catch {
    return fallback;
  }
};
