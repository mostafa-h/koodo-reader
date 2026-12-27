/** Where a word is on the page area, in pixels from its upper left corner. */
export interface WordBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** More words than any screen shows; the rest fades with the page. */
const MAX_WORDS = 3000;
/** Scripts without spaces between words are taken in small pieces. */
const WORD =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{1,2}[\p{P}]*|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]+/gu;

/** The words of a book's visible text, in reading order. */
export const wordsOnPage = (range: Range | null, area: DOMRect): WordBox[] => {
  const doc = range?.startContainer.ownerDocument;
  const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
  if (!range || !doc || !frame) return [];
  const walker = doc.createTreeWalker(
    range.commonAncestorContainer,
    NodeFilter.SHOW_TEXT
  );
  const words: WordBox[] = [];
  const piece = doc.createRange();
  // A long chapter has many texts before the ones on this page.
  let node: Node | null = range.startContainer;
  walker.currentNode = node;
  if (node.nodeType !== Node.TEXT_NODE) node = walker.nextNode();
  node ??= walker.root;
  for (; node && words.length < MAX_WORDS; node = walker.nextNode()) {
    if (range.comparePoint(node, 0) > 0) break;
    if (node.nodeType !== Node.TEXT_NODE) continue;
    for (const match of (node as Text).data.matchAll(WORD)) {
      piece.setStart(node, match.index);
      piece.setEnd(node, match.index + match[0].length);
      for (const rect of piece.getClientRects()) {
        const x = rect.x + frame.x - area.x;
        const y = rect.y + frame.y - area.y;
        const { width, height } = rect;
        if (width < 1 || height < 1) continue;
        if (x + width < 0 || x > area.width || y + height < 0) continue;
        if (y > area.height) continue;
        words.push({ x, y, width, height });
      }
    }
  }
  return words;
};
