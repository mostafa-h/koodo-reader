/**
 * PDF highlights in the old reader's format: rectangles in PDF page
 * coordinates, one per line of the selection, as [x1, y1, x2, y2].
 * Stored as JSON in a note's `range`: { page, coords, readerMode }.
 */

export interface PdfNoteRange {
  page: number;
  coords: number[][];
  readerMode?: string;
}

/** The parts of a pdf.js viewport used here. */
export interface ViewportLike {
  width: number;
  height: number;
  convertToPdfPoint(x: number, y: number): number[];
  convertToViewportRectangle(rect: number[]): number[];
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const parsePdfRange = (range: string): PdfNoteRange | null => {
  try {
    const parsed = JSON.parse(range);
    if (parsed && Array.isArray(parsed.coords)) {
      return { ...parsed, page: parseInt(parsed.page, 10) || 0 };
    }
  } catch {
    // Not a PDF highlight.
  }
  return null;
};

/** One box per line, merging boxes whose bottoms are within 5px (as the old reader does). */
export const mergeLineRects = (rects: Box[]): Box[] => {
  const lines: Box[] = [];
  for (const rect of rects) {
    if (rect.right - rect.left <= 0 || rect.bottom - rect.top <= 0) continue;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.bottom - rect.bottom) < 5) {
      last.left = Math.min(last.left, rect.left);
      last.right = Math.max(last.right, rect.right);
      last.top = Math.min(last.top, rect.top);
    } else {
      // Copy the fields: a DOMRect's are getters, which spreading skips.
      lines.push({
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      });
    }
  }
  return lines;
};

/**
 * PDF coordinates for selection boxes. `origin` is the page image's box in
 * the same (client) coordinates as the selection, so any zoom or transform
 * of the page cancels out.
 */
export const selectionCoords = (
  rects: Box[],
  origin: Box,
  viewport: ViewportLike
): number[][] => {
  const width = origin.right - origin.left;
  if (width <= 0) return [];
  const factor = viewport.width / width;
  return mergeLineRects(rects).map((r) => [
    ...viewport.convertToPdfPoint(
      (r.left - origin.left) * factor,
      (r.top - origin.top) * factor
    ),
    ...viewport.convertToPdfPoint(
      (r.right - origin.left) * factor,
      (r.bottom - origin.top) * factor
    ),
  ]);
};

/** Boxes to draw, in the page document's pixels, for stored coordinates. */
export const viewportBoxes = (viewport: ViewportLike, coords: number[][]) => {
  const boxes: { left: number; top: number; width: number; height: number }[] =
    [];
  for (const rect of coords) {
    if (!Array.isArray(rect) || rect.length < 4) continue;
    const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(rect);
    const width = Math.abs(x1 - x2);
    const height = Math.abs(y1 - y2);
    // The old reader skips empty boxes and boxes as big as the page.
    if (!width || !height) continue;
    if (
      Math.abs(height - viewport.height) < 10 ||
      Math.abs(width - viewport.width) < 10
    )
      continue;
    boxes.push({
      left: Math.min(x1, x2),
      top: Math.min(y1, y2),
      width,
      height,
    });
  }
  return boxes;
};
