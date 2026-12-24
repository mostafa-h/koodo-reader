/** Sizes and places of context menus and their submenus. */
export const CONTEXT_MENU_WIDTH = 200;
export const CONTEXT_MENU_ITEM_HEIGHT = 33;
export const CONTEXT_MENU_PADDING = 5;
/** From the left edge of a menu to that of its submenu. */
export const SUBMENU_GAP = 195;

/** Kept free between a menu and the window's edges. */
const MARGIN = 8;

interface Viewport {
  width: number;
  height: number;
}
interface Position {
  left: number;
  top: number;
}

const windowSize = (): Viewport => ({
  width: window.innerWidth,
  height: window.innerHeight,
});

export const estimateMenuHeight = (items: number): number =>
  items * CONTEXT_MENU_ITEM_HEIGHT + 2 * CONTEXT_MENU_PADDING;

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

/** Level with its item, or upwards from the item's lower edge. */
export const getSubmenuPosition = (
  left: number,
  top: number,
  itemHeight: number,
  width: number,
  height: number,
  viewport = windowSize()
): Position => {
  const fits = top + height <= viewport.height - MARGIN;
  return clampMenuPosition(
    left,
    fits ? top : top + itemHeight - height,
    width,
    height,
    viewport
  );
};

export const shouldSubmenuOpenLeft = (
  left: number,
  width: number,
  viewport = windowSize()
): boolean => left + SUBMENU_GAP + width > viewport.width - MARGIN;
