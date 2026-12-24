/**
 * Rows of tiles in a long list, of which only those in sight are drawn. Rows
 * differ in height: a row that was drawn has its own, the others a guess.
 */
export type TileView = "card" | "list" | "cover";

export interface Grid {
  columns: number;
  /** Of a tile, as CSS. */
  width: string;
  /** Height of a tile that wasn't drawn yet. */
  guess: number;
}

/** Sizes that belong to the ones in tile.css. */
export const cardWidth = (scale: number) => 133 * scale + 8;
const COVER_WIDTH = 420;

/** `width` is the room inside the list. */
export const getGrid = (
  view: TileView,
  width: number,
  scale: number,
  isPhone: boolean,
  isWhole = false
): Grid => {
  if (view === "list")
    return { columns: 1, width: "100%", guess: isPhone ? 84 : 82 };
  if (view === "cover") {
    const columns = isPhone ? 1 : Math.floor(width / COVER_WIDTH);
    return columns > 1
      ? { columns, width: `${COVER_WIDTH}px`, guess: 204 }
      : { columns: 1, width: "100%", guess: isPhone ? 192 : 204 };
  }
  if (isPhone) {
    const columns = Math.max(3, Math.floor(width / 124));
    const cover = ((width / columns - 12) * (isWhole ? 168 : 150)) / 105;
    return { columns, width: `calc(100% / ${columns})`, guess: cover + 113 };
  }
  const tile = cardWidth(scale);
  return {
    columns: Math.max(1, Math.floor(width / tile)),
    width: `${tile}px`,
    guess: (isWhole ? 178 : 160) * scale + 103,
  };
};

/**
 * Where each row starts, and at the end where the list does. `heightOf` gives
 * the height of a tile that was drawn.
 */
export const getRowStarts = (
  count: number,
  { columns, guess }: Grid,
  heightOf: (index: number) => number | undefined
): number[] => {
  const starts = [0];
  for (let index = 0; index < count; index += columns) {
    let height = 0;
    for (let i = index; i < Math.min(index + columns, count); i++)
      height = Math.max(height, heightOf(i) ?? guess);
    starts.push(starts[starts.length - 1] + height);
  }
  return starts;
};

/** The row at a distance from the top. */
export const findRow = (starts: number[], top: number): number => {
  let low = 0;
  let high = Math.max(0, starts.length - 2);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (starts[middle] <= top) low = middle;
    else high = middle - 1;
  }
  return low;
};

export const EXTRA_ROWS = 2;

/** The first row to draw and the one after the last. */
export const getRange = (
  starts: number[],
  top: number,
  height: number
): { first: number; end: number } => {
  const rows = starts.length - 1;
  return {
    first: Math.max(0, findRow(starts, top) - EXTRA_ROWS),
    end: Math.min(rows, findRow(starts, top + height) + 1 + EXTRA_ROWS),
  };
};

/** Where to scroll to have the same tile at the top after rows have changed. */
export const getPlace = (
  starts: number[],
  { columns }: Grid,
  { index, offset }: { index: number; offset: number }
): number => {
  const row = Math.min(Math.floor(index / columns), starts.length - 2);
  if (row < 0) return 0;
  return starts[row] + Math.min(offset, starts[row + 1] - starts[row] - 1);
};
