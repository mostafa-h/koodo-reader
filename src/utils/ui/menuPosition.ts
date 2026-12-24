/** Places of context menus and their submenus. */

/** Kept free between a menu and the window's edges. */
const MARGIN = 8;
/** How far a submenu lies over the menu it belongs to. */
const OVERLAP = 4;

interface Viewport {
  width: number;
  height: number;
}
interface Position {
  left: number;
  top: number;
}
type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

const windowSize = (): Viewport => ({
  width: window.innerWidth,
  height: window.innerHeight,
});

/** Keeps a menu in the window; one that is too large starts at its edge. */
export const clampMenuPosition = (
  left: number,
  top: number,
  width: number,
  height: number,
  viewport = windowSize()
): Position => ({
  left: Math.max(MARGIN, Math.min(left, viewport.width - width - MARGIN)),
  top: Math.max(MARGIN, Math.min(top, viewport.height - height - MARGIN)),
});

/**
 * Beside its item: at the right, or else at the left; the other way round when
 * the menu itself went to the left. Where neither has room (phones) it goes
 * over the menu, below its item or above it.
 */
export const placeSubmenu = (
  menu: Box,
  item: Box,
  width: number,
  height: number,
  isLeftFirst = false,
  viewport = windowSize()
): Position => {
  const right = menu.right - OVERLAP;
  const left = menu.left + OVERLAP - width;
  const fits = (x: number) =>
    x >= MARGIN && x + width <= viewport.width - MARGIN;
  const side = (isLeftFirst ? [left, right] : [right, left]).find(fits);
  if (side !== undefined)
    return clampMenuPosition(side, item.top, width, height, viewport);
  const isRoomBelow = item.bottom + height <= viewport.height - MARGIN;
  return clampMenuPosition(
    menu.left + 4 * OVERLAP,
    isRoomBelow ? item.bottom : item.top - height,
    width,
    height,
    viewport
  );
};

/**
 * Whether the pointer is on its way to a menu: it went from one place to
 * another inside the triangle between the first and the menu's near side.
 */
export const isHeadingTo = (
  menu: Box,
  from: { x: number; y: number },
  to: { x: number; y: number }
): boolean => {
  const edge = menu.left > from.x ? menu.left : menu.right;
  const way = edge - from.x;
  const done = (to.x - from.x) / way;
  if (!way || done <= 0 || done > 1) return false;
  return (
    to.y >= from.y + (menu.top - from.y) * done &&
    to.y <= from.y + (menu.bottom - from.y) * done
  );
};
