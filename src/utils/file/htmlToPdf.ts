/**
 * Draws a page of HTML into an A4 PDF, with html2canvas and pdf-lib, which
 * index.html loads.
 */
const A4 = { width: 595.28, height: 841.89 };
const MARGIN = (72 / 2.54) * 1;
const WIDTH = 718;
const PAGE_HEIGHT = Math.floor(
  (WIDTH * (A4.height - 2 * MARGIN)) / (A4.width - 2 * MARGIN)
);
const SCALE = 2;

export const canMakePdf = () => !!(window as any).html2canvas;

/** Shows the page in a hidden frame without scripts. */
const openFrame = (html: string) =>
  new Promise<HTMLIFrameElement>((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-same-origin");
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${WIDTH}px;height:${PAGE_HEIGHT}px;border:0`;
    frame.onload = () => resolve(frame);
    frame.srcdoc = html;
    document.body.append(frame);
  });

/** Letters may be drawn a little outside of their line. */
const LINE_EDGE = 3;

/** Top and bottom of every line of text. */
const getLines = (doc: Document): [number, number][] => {
  const lines: [number, number][] = [];
  const texts = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    for (const { top, bottom } of range.getClientRects())
      lines.push([top - LINE_EDGE, bottom + LINE_EDGE]);
  }
  return lines.sort((a, b) => a[0] - b[0]);
};

/** Where pages start: between entries, or between lines in a long one. */
export const findPageStarts = (
  height: number,
  pageHeight: number,
  entries: [number, number][],
  lines: [number, number][]
): number[] => {
  const starts = [0];
  for (;;) {
    const start = starts[starts.length - 1];
    let end = start + pageHeight;
    if (end >= height) return starts;
    for (const blocks of [entries, lines]) {
      // Moves up as long as something is cut in two.
      for (const [top, bottom] of [...blocks].reverse())
        if (top < end && bottom > end && top >= start + 1) end = top;
    }
    starts.push(Math.floor(end) > start ? Math.floor(end) : start + pageHeight);
  }
};

export const htmlToPdf = async (html: string): Promise<Blob> => {
  const frame = await openFrame(html);
  try {
    const doc = frame.contentDocument!;
    // The sheet has its own margin.
    doc.querySelector("main")!.style.padding = "0";
    await doc.fonts?.ready;
    const height = Math.ceil(doc.body.getBoundingClientRect().height);
    frame.style.height = `${height}px`;
    const starts = findPageStarts(
      height,
      PAGE_HEIGHT,
      [...doc.querySelectorAll("article")].map((entry) => {
        // A book's name stays with its first entry.
        const isFirst = !entry.previousElementSibling?.matches("article");
        const from = isFirst ? entry.parentElement! : entry;
        return [
          from.getBoundingClientRect().top,
          entry.getBoundingClientRect().bottom,
        ];
      }),
      getLines(doc)
    );

    const pdf = await (window as any).PDFLib.PDFDocument.create();
    const unit = (A4.width - 2 * MARGIN) / WIDTH;
    for (const [i, start] of starts.entries()) {
      const part = Math.min(starts[i + 1] ?? height, height) - start;
      const canvas: HTMLCanvasElement = await (window as any).html2canvas(
        doc.body,
        {
          y: start,
          width: WIDTH,
          height: part,
          windowWidth: WIDTH,
          windowHeight: height,
          scale: SCALE,
          backgroundColor: "#ffffff",
          logging: false,
        }
      );
      const picture = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.92));
      pdf.addPage([A4.width, A4.height]).drawImage(picture, {
        x: MARGIN,
        y: A4.height - MARGIN - part * unit,
        width: WIDTH * unit,
        height: part * unit,
      });
    }
    return new Blob([await pdf.save()], { type: "application/pdf" });
  } finally {
    frame.remove();
  }
};
