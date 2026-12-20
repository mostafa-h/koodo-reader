// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  cleanText,
  findLegacyBlock,
  findTextRange,
  legacyBlocks,
  legacyPositionAt,
  noteText,
  rangeAtStart,
} from "./legacy";
import {
  mergeLineRects,
  parsePdfRange,
  selectionCoords,
  viewportBoxes,
} from "./pdfNotes";

/**
 * jsdom 15 has no Range. A small stand-in with what these functions use:
 * boundaries, collapse, selectNodeContents and toString.
 */
class TestRange {
  startContainer!: Node;
  startOffset = 0;
  endContainer!: Node;
  endOffset = 0;
  constructor(private doc: Document) {}
  get collapsed() {
    return (
      this.startContainer === this.endContainer &&
      this.startOffset === this.endOffset
    );
  }
  setStart(node: Node, offset: number) {
    this.startContainer = node;
    this.startOffset = offset;
    if (!this.endContainer) this.setEnd(node, offset);
  }
  setEnd(node: Node, offset: number) {
    this.endContainer = node;
    this.endOffset = offset;
  }
  selectNodeContents(node: Node) {
    this.setStart(node, 0);
    this.setEnd(node, node.childNodes.length);
  }
  collapse(toStart: boolean) {
    if (toStart) this.setEnd(this.startContainer, this.startOffset);
    else this.setStart(this.endContainer, this.endOffset);
  }
  toString() {
    const walker = this.doc.createTreeWalker(this.doc, NodeFilter.SHOW_TEXT);
    let out = "";
    let inside = false;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent || "";
      const from = n === this.startContainer ? this.startOffset : 0;
      if (n === this.startContainer) inside = true;
      if (!inside) continue;
      if (n === this.endContainer)
        return out + text.slice(from, this.endOffset);
      out += text.slice(from);
    }
    return out;
  }
}

const page = (body: string) => {
  const doc = new DOMParser().parseFromString(
    `<!DOCTYPE html><html><head><title>T</title></head><body>${body}</body></html>`,
    "text/html"
  );
  if (!doc.createRange) (doc as any).createRange = () => new TestRange(doc);
  return doc;
};

const CHAPTER = `
  <div id="wrap">
    <h2>CHAPTER 1. Loomings.</h2>
    <p>Call me Ishmael. Some years ago—never mind how long precisely.</p>
    <p>There now is your insular city of the Manhattoes, belted round by wharves.</p>
    <blockquote><p>Whenever I find myself growing grim about the mouth.</p></blockquote>
    <p>Call me Ishmael. Some years ago—never mind how long precisely.</p>
  </div>
  loose text in the body`;

describe("old reader positions", () => {
  it("lists blocks like the old reader, body text included", () => {
    const doc = page(CHAPTER);
    const blocks = legacyBlocks(doc.body);
    expect(blocks.map((b) => (b as Element).localName ?? "#text")).toEqual([
      "div",
      "h2",
      "p",
      "p",
      "blockquote",
      "p",
      "p",
      "#text",
    ]);
  });

  it("finds the stored block near its count", () => {
    const doc = page(CHAPTER);
    const blocks = legacyBlocks(doc.body);
    // The same paragraph appears twice; count decides.
    const text = blocks[6].textContent!.slice(0, 200);
    expect(findLegacyBlock(doc.body, { text, count: 6 })).toBe(blocks[6]);
    expect(findLegacyBlock(doc.body, { text, count: 2 })).toBe(blocks[2]);
    // Count off by more than one: the nearest block with the text.
    expect(findLegacyBlock(doc.body, { text, count: 9 })).toBe(blocks[6]);
    // Text gone: the block at count.
    expect(findLegacyBlock(doc.body, { text: "missing", count: 3 })).toBe(
      blocks[3]
    );
    expect(findLegacyBlock(doc.body, { text: "missing" })).toBeNull();
  });

  it("writes the innermost block's text and index", () => {
    const doc = page(CHAPTER);
    const inner = doc.querySelector("blockquote p")!;
    const at = legacyPositionAt(doc.body, inner.firstChild!);
    expect(at).toEqual({
      text: "Whenever I find myself growing grim about the mouth.",
      count: 5,
    });
    // Round trip: the old reader's lookup takes the first block within one
    // place that holds the text, here the blockquote that starts with it.
    expect(findLegacyBlock(doc.body, at!)).toBe(inner.parentElement);
  });

  it("uses the next block for a spot between blocks", () => {
    // <section> and <span> are not blocks to the old reader.
    const doc = page(`<section><span>x</span></section><p>After.</p>`);
    const at = legacyPositionAt(doc.body, doc.querySelector("span")!);
    expect(at).toEqual({ text: "After.", count: 0 });
  });

  it("starts a range at a block's first visible character", () => {
    const doc = page(`<p>\n   <b> Hello</b> world</p>`);
    const range = rangeAtStart(doc, doc.querySelector("p")!);
    expect(range.collapsed).toBe(true);
    expect(range.startContainer.textContent).toBe(" Hello");
    expect(range.startOffset).toBe(1);
  });

  it("cleans text like the old reader", () => {
    expect(cleanText("  a-b_c=d+e\n\tf ")).toBe("abcdef");
    expect(cleanText("x".repeat(150)).length).toBe(100);
  });
});

describe("old reader highlights", () => {
  it("finds a highlight's text across elements and whitespace", () => {
    const doc = page(`<p>The <i>white</i>\n   whale swims.</p>`);
    const range = findTextRange(doc.body, noteText("white  whale"))!;
    expect(range.toString().replace(/\s+/g, " ")).toBe("white whale");
  });

  it("picks the match nearest the stored offset", () => {
    const doc = page(CHAPTER);
    const repeated = "Call me Ishmael.";
    const first = findTextRange(doc.body, repeated, 0)!;
    const second = findTextRange(doc.body, repeated, 10_000)!;
    expect(first.startContainer).not.toBe(second.startContainer);
    expect(
      first.startContainer.compareDocumentPosition(second.startContainer) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(second.toString()).toBe(repeated);
  });

  it("ignores the head and returns nothing when the text is missing", () => {
    const doc = page(`<p>Body</p>`);
    expect(findTextRange(doc.body, "T")).toBeNull();
    expect(findTextRange(doc.body, "   ")).toBeNull();
  });
});

describe("PDF highlights", () => {
  // A 600×800 page shown at scale 1: PDF y grows upwards.
  const viewport = {
    width: 600,
    height: 800,
    convertToPdfPoint: (x: number, y: number) => [x, 800 - y],
    convertToViewportRectangle: ([x1, y1, x2, y2]: number[]) => [
      x1,
      800 - y1,
      x2,
      800 - y2,
    ],
  };

  it("merges selection boxes into lines", () => {
    const lines = mergeLineRects([
      { left: 10, top: 100, right: 50, bottom: 112 },
      { left: 50, top: 99, right: 90, bottom: 113 },
      { left: 10, top: 120, right: 70, bottom: 132 },
      { left: 0, top: 0, right: 0, bottom: 10 },
    ]);
    expect(lines).toEqual([
      { left: 10, top: 99, right: 90, bottom: 112 },
      { left: 10, top: 120, right: 70, bottom: 132 },
    ]);
  });

  it("stores page coordinates whatever the zoom, and draws them back", () => {
    // The page image is shown at half size, 20px from the frame's corner.
    const origin = { left: 20, top: 20, right: 320, bottom: 420 };
    const coords = selectionCoords(
      [{ left: 70, top: 70, right: 120, bottom: 80 }],
      origin,
      viewport
    );
    expect(coords).toEqual([[100, 700, 200, 680]]);
    expect(viewportBoxes(viewport, coords)).toEqual([
      { left: 100, top: 100, width: 100, height: 20 },
    ]);
  });

  it("skips empty and page-sized boxes, and bad records", () => {
    expect(
      viewportBoxes(viewport, [
        [0, 0, 600, 800],
        [5, 5, 5, 9],
        [1, 2],
      ])
    ).toEqual([]);
    expect(parsePdfRange('{"page":"3","coords":[]}')).toEqual({
      page: 3,
      coords: [],
    });
    expect(parsePdfRange('{"characterRange":{"start":1,"end":2}}')).toBeNull();
    expect(parsePdfRange("")).toBeNull();
  });
});
