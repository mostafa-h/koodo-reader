/**
 * Reading the old reader's positions and highlights, and writing them back.
 *
 * The old reader (kookit) shows a book chapter by chapter. Its chapters are
 * the sections of the same foliate-js book objects the new reader uses, so a
 * chapter number (`chapterDocIndex`) is a section index here too.
 *
 * - A position is the first 200 characters of a block element (`text`) and
 *   that block's place in the chapter's list of blocks (`count`).
 * - A highlight is a rangy character range in the chapter body (`range`),
 *   plus the highlighted text. PDF highlights are rectangles in PDF page
 *   coordinates instead (handled in the reader page).
 *
 * The functions below turn these into DOM ranges in a section document and
 * back, so both readers keep seeing the same places.
 */
import rangy from "rangy/lib/rangy-core.js";
import "rangy/lib/rangy-textrange";

/** The elements the old reader counts as blocks, in its own order. */
export const BLOCK_SELECTOR =
  "h1,h2,h3,h4,h5,h6,p,div,ul,dl,ol,li,dt,dd,pre,blockquote,address,kookitmarker";

/**
 * The old reader's block list for a chapter body. It wraps text that sits
 * directly in the body in a <p>, so such text counts as a block too.
 */
export const legacyBlocks = (body: Element): Node[] => {
  const blocks: Node[] = [];
  for (const child of Array.from(body.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (child.textContent?.trim()) blocks.push(child);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as Element;
      if (el.matches(BLOCK_SELECTOR)) blocks.push(el);
      blocks.push(...Array.from(el.querySelectorAll(BLOCK_SELECTOR)));
    }
  }
  return blocks;
};

/** The old reader's text comparison: first 100 characters, some marks dropped. */
export const cleanText = (text: string) =>
  text
    .trim()
    .replace(/(\r\n|\n|\r|\t)/gm, "")
    .substring(0, 100)
    .replace(/[=\-_+]/g, "");

/** Text without any whitespace, for comparing selections. */
export const squash = (text: string) => text.replace(/\s+/g, "");

export interface LegacyPosition {
  text?: string;
  count?: string | number;
}

/**
 * The block a stored position points at, found the way the old reader finds
 * it (a block containing the text, within one place of `count`), with looser
 * fallbacks for when the two readers' documents differ a little.
 */
export const findLegacyBlock = (
  body: Element,
  position: LegacyPosition
): Node | null => {
  const blocks = legacyBlocks(body);
  const count = parseInt(String(position.count ?? ""), 10);
  const hasCount = Number.isFinite(count);
  const wanted = position.text ? cleanText(position.text) : "";
  if (wanted) {
    const containing = blocks
      .map((node, index) => ({ node, index }))
      .filter(({ node }) => {
        const text = cleanText(node.textContent || "");
        return text && text.includes(wanted);
      });
    const near = containing.find(
      ({ index }) => !hasCount || Math.abs(index - count) < 2
    );
    if (near) return near.node;
    if (containing.length) {
      if (!hasCount) return containing[0].node;
      return containing.reduce((best, item) =>
        Math.abs(item.index - count) < Math.abs(best.index - count)
          ? item
          : best
      ).node;
    }
  }
  if (hasCount && blocks[count]) return blocks[count];
  return null;
};

/** A collapsed range at the start of a node's first visible text. */
export const rangeAtStart = (doc: Document, node: Node): Range => {
  const range = doc.createRange();
  const walker = doc.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let text: Node | null = node.nodeType === Node.TEXT_NODE ? node : null;
  if (!text) {
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.textContent?.trim()) {
        text = n;
        break;
      }
    }
  }
  if (text) {
    const offset = Math.max(0, (text.textContent || "").search(/\S/));
    range.setStart(text, offset);
  } else {
    range.selectNodeContents(node);
  }
  range.collapse(true);
  return range;
};

/** The old reader's `text` and `count` for a spot in a section document. */
export const legacyPositionAt = (
  body: Element,
  node: Node
): { text: string; count: number } | null => {
  const blocks = legacyBlocks(body);
  let index = -1;
  // Blocks are listed parents first, so the last match is the innermost.
  blocks.forEach((block, i) => {
    if ((block === node || block.contains(node)) && block.textContent?.trim())
      index = i;
  });
  if (index < 0) {
    index = blocks.findIndex(
      (block) =>
        block.textContent?.trim() &&
        node.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  }
  if (index < 0) return null;
  return {
    text: (blocks[index].textContent || "").substring(0, 200),
    count: index,
  };
};

const ensureRangy = () => {
  if (!rangy.initialized) rangy.init();
};

export interface CharRange {
  characterRange: { start: number; end: number };
  backward?: boolean;
}

/** The character range the old reader stores for a selection. */
export const toCharRange = (doc: Document, range: Range): CharRange => {
  ensureRangy();
  const r = rangy.createRange(doc);
  r.setStart(range.startContainer, range.startOffset);
  r.setEnd(range.endContainer, range.endOffset);
  const { start, end } = r.toCharacterRange(doc.body);
  return { characterRange: { start, end }, backward: false };
};

/** A stored character range as a DOM range, the way the old reader reads it. */
export const fromCharRange = (doc: Document, saved: CharRange): Range => {
  ensureRangy();
  const r = rangy.createRange(doc);
  const { start, end } = saved.characterRange;
  r.selectCharacters(doc, start, end);
  const range = doc.createRange();
  range.setStart(r.startContainer, r.startOffset);
  range.setEnd(r.endContainer, r.endOffset);
  return range;
};

const SKIPPED = new Set(["script", "style", "title", "head", "noscript"]);

/**
 * Finds `text` in a document, ignoring whitespace. With several matches it
 * takes the one nearest `near`, a character index as the old reader counts
 * (whitespace runs count as one character, which is close enough to choose).
 */
export const findTextRange = (
  body: Element,
  text: string,
  near?: number
): Range | null => {
  const needle = squash(text);
  if (!needle) return null;
  const doc = body.ownerDocument;
  const nodes: Text[] = [];
  const squashedStart: number[] = [];
  const collapsedStart: number[] = [];
  let squashed = "";
  let collapsed = 0;
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      for (
        let el = node.parentElement;
        el && el !== body;
        el = el.parentElement
      )
        if (SKIPPED.has(el.localName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const value = n.textContent || "";
    nodes.push(n as Text);
    squashedStart.push(squashed.length);
    collapsedStart.push(collapsed);
    squashed += squash(value);
    collapsed += value.replace(/\s+/g, " ").length;
  }
  const matches: number[] = [];
  for (
    let i = squashed.indexOf(needle);
    i >= 0;
    i = squashed.indexOf(needle, i + 1)
  )
    matches.push(i);
  if (!matches.length) return null;

  // Text node and offset of the k-th non-whitespace character.
  const locate = (k: number): [Text, number, number] => {
    let lo = 0;
    let hi = nodes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (squashedStart[mid] <= k) lo = mid;
      else hi = mid - 1;
    }
    // Skip text nodes that hold only whitespace.
    while (lo < nodes.length - 1 && squashedStart[lo + 1] <= k) lo++;
    const value = nodes[lo].textContent || "";
    let seen = squashedStart[lo];
    for (let i = 0; i < value.length; i++) {
      if (/\s/.test(value[i])) continue;
      if (seen === k) return [nodes[lo], i, collapsedStart[lo] + i];
      seen++;
    }
    return [nodes[lo], value.length, collapsedStart[lo] + value.length];
  };

  let best = matches[0];
  if (matches.length > 1 && typeof near === "number" && Number.isFinite(near)) {
    let bestDistance = Infinity;
    for (const match of matches) {
      const distance = Math.abs(locate(match)[2] - near);
      if (distance < bestDistance) {
        best = match;
        bestDistance = distance;
      }
    }
  }
  const [startNode, startOffset] = locate(best);
  const [endNode, endOffset] = locate(best + needle.length - 1);
  const range = doc.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset + 1);
  return range;
};

/** Cleans selected text the way the old reader does before saving a note. */
export const noteText = (text: string) =>
  text
    .replace(/\s\s/g, "")
    .replace(/\r/g, "")
    .replace(/\n/g, "")
    .replace(/\t/g, "")
    .replace(/\f/g, "");

/**
 * The range a stored highlight covers in a rendered section document: the
 * old reader's character range when it still covers the same text, else a
 * search for the text near that place.
 */
export const legacyHighlightRange = (
  doc: Document,
  note: { text: string; range: string }
): Range | null => {
  let saved: CharRange | null = null;
  try {
    const parsed = JSON.parse(note.range);
    if (parsed?.characterRange) saved = parsed;
  } catch {
    // Not a character range.
  }
  if (saved) {
    try {
      const range = fromCharRange(doc, saved);
      if (squash(range.toString()) === squash(note.text)) return range;
    } catch {
      // rangy cannot read this document; search instead.
    }
  }
  if (!doc.body) return null;
  return findTextRange(doc.body, note.text, saved?.characterRange.start);
};
