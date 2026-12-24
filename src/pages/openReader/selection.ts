/** Selected text in the pages of a book. */
import type { PageSelection } from "./annotations";

export interface SelectionPlace extends PageSelection {
  text: string;
  /** Where it is in the window: its middle, and its upper and lower edge. */
  x: number;
  top: number;
  bottom: number;
}

export const readSelection = (
  doc: Document,
  index: number
): SelectionPlace | null => {
  const selected = doc.getSelection();
  if (!selected || selected.isCollapsed || !selected.rangeCount) return null;
  const text = selected.toString();
  if (!text.trim()) return null;
  const range = selected.getRangeAt(0).cloneRange();
  const rect = range.getBoundingClientRect();
  const frame = doc.defaultView?.frameElement?.getBoundingClientRect();
  return {
    doc,
    index,
    range,
    text,
    x: (frame?.left ?? 0) + rect.left + rect.width / 2,
    top: (frame?.top ?? 0) + rect.top,
    bottom: (frame?.top ?? 0) + rect.bottom,
  };
};

/** What is selected in the pages shown now. */
export const selectionIn = (view: any): SelectionPlace | null => {
  for (const { doc, index } of view?.renderer?.getContents?.() ?? []) {
    const found = doc && readSelection(doc, index);
    if (found) return found;
  }
  return null;
};

/** Fingers and lines of text aren't exact. */
const SLACK = 3;

/** Whether a place in the page (as events give it) is on the text. */
export const isOnSelection = (
  { range }: PageSelection,
  x: number,
  y: number
): boolean =>
  [...range.getClientRects()].some(
    (rect) =>
      x >= rect.left - SLACK &&
      x <= rect.right + SLACK &&
      y >= rect.top - SLACK &&
      y <= rect.bottom + SLACK
  );
