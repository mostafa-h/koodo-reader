/**
 * Bookmarks in the new reader. They are the old reader's `bookmarks`
 * records: `cfi` holds the book's position record as JSON (the same record
 * as `recordLocation`), so a bookmark made in either reader opens in both.
 */
import Bookmark from "../../models/Bookmark";
import {
  startLocation,
  type StartLocation,
} from "../../engine/reader/position";
import { findLegacyBlock, rangeAtStart } from "../../engine/reader/legacy";

/** The position record a bookmark stores. */
export const bookmarkRecord = (bookmark: Pick<Bookmark, "cfi">): any => {
  try {
    const record = JSON.parse(bookmark.cfi);
    if (record && typeof record === "object") return record;
  } catch {
    // Very old bookmarks kept a bare CFI.
  }
  return { cfi: bookmark.cfi };
};

/** Where a bookmark opens. */
export const bookmarkStart = (bookmark: Pick<Bookmark, "cfi">) =>
  startLocation(bookmarkRecord(bookmark));

/** The text shown for a bookmark: the page's first words. */
export const bookmarkLabel = (text: string) =>
  text.replace(/\s+/g, " ").trim().slice(0, 200);

export const makeBookmark = (
  bookKey: string,
  record: any,
  text: string,
  chapter: string
) =>
  new Bookmark(
    bookKey,
    JSON.stringify(record),
    bookmarkLabel(text),
    String(record?.percentage ?? ""),
    chapter
  );

/**
 * Whether a bookmark's position is on the page shown. Only pages in view
 * are looked at, so nothing is loaded.
 */
export const isOnPage = async (view: any, start: StartLocation) => {
  const contents: any[] = view?.renderer?.getContents?.() ?? [];
  const visible: Range | undefined = view?.lastLocation?.range;
  let index: number | undefined;
  let range: ((doc: Document) => Range | null) | null = null;
  if (start.kind === "cfi") {
    try {
      const nav = await view.resolveNavigation(start.cfi);
      index = nav?.index;
      if (typeof nav?.anchor === "function") range = nav.anchor;
    } catch {
      return false;
    }
  } else if (start.kind === "legacy") {
    index = start.index;
    if (start.text && !(parseInt(start.page, 10) > 0))
      range = (doc) => {
        const block = doc.body ? findLegacyBlock(doc.body, start) : null;
        return block ? rangeAtStart(doc, block) : null;
      };
  } else return false;
  if (view.isFixedLayout) {
    // Fixed-layout pages carry no index; the page shown (or both pages of
    // a spread) is what counts.
    const current = view.lastLocation?.section?.current;
    if (!Number.isInteger(index) || !Number.isInteger(current)) return false;
    return index === current || (contents.length > 1 && index === current + 1);
  }
  const content = contents.find((c) => c.index === index);
  if (!content) return false;
  if (!range || !visible) return false;
  try {
    const r = range(content.doc);
    if (
      !r ||
      r.startContainer.ownerDocument !== visible.startContainer.ownerDocument
    )
      return false;
    return visible.comparePoint(r.startContainer, r.startOffset) === 0;
  } catch {
    return false;
  }
};
