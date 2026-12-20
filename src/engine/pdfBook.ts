/**
 * A PDF as a foliate-js book, so <foliate-view> can show it with its
 * fixed-layout renderer. Adapted from foliate-js's pdf.js (MIT), which
 * loads its own copy of pdf.js; this one uses pdfjs-dist through ./pdf.ts.
 */
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import viewerCSS from "pdfjs-dist/web/pdf_viewer.css?raw";
import { getPdfMetadata, loadPdfJs, openPDF, type PdfJs } from "./pdf";
import type { FoliateBook } from "./openBook";

/** The image URL shown in each page document, freed when it is redrawn. */
const pageImages = new WeakMap<Document, string>();
/** The viewport each page document was last drawn with. */
const pageViewports = new WeakMap<Document, PageViewport>();

export type PageViewport = ReturnType<PDFPageProxy["getViewport"]>;

/**
 * The pdf.js viewport a page document was drawn with. Its units are the
 * page document's own CSS pixels (the page image is that many pixels wide),
 * so it converts between those and PDF page coordinates.
 */
export const pageViewport = (doc: Document) => pageViewports.get(doc) ?? null;

/** Draws a page, its selectable text and its links into a section document. */
const render = async (
  pdfjs: PdfJs,
  page: PDFPageProxy,
  doc: Document,
  zoom: number
) => {
  const scale = zoom * devicePixelRatio;
  doc.documentElement.style.transform = `scale(${1 / devicePixelRatio})`;
  doc.documentElement.style.transformOrigin = "top left";
  doc.documentElement.style.setProperty("--scale-factor", String(scale));
  const viewport = page.getViewport({ scale });
  pageViewports.set(doc, viewport);

  // The canvas must belong to the main document, where pdf.js loads fonts.
  const canvas = document.createElement("canvas");
  canvas.height = viewport.height;
  canvas.width = viewport.width;
  const canvasContext = canvas.getContext("2d")!;
  await page.render({ canvas, canvasContext, viewport } as any).promise;
  // Book frames may not run scripts, and such frames do not show a canvas's
  // drawing, so the page goes in as an image.
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve)
  );
  if (!blob) throw new Error("Could not draw the page");
  const img = doc.createElement("img");
  img.alt = "";
  img.width = canvas.width;
  img.height = canvas.height;
  img.style.display = "block";
  img.src = URL.createObjectURL(blob);
  await img.decode().catch(() => {});
  const previous = pageImages.get(doc);
  if (previous) URL.revokeObjectURL(previous);
  pageImages.set(doc, img.src);
  doc.querySelector("#canvas")!.replaceChildren(img);
  canvas.width = canvas.height = 0;

  const container = doc.querySelector(".textLayer") as HTMLElement;
  container.replaceChildren();
  const textLayer = new pdfjs.TextLayer({
    textContentSource: page.streamTextContent(),
    container,
    viewport,
  });
  await textLayer.render();
  // Hide the off-screen canvases pdf.js adds while measuring text.
  for (const hidden of document.querySelectorAll<HTMLElement>(
    ".hiddenCanvasElement"
  )) {
    Object.assign(hidden.style, {
      position: "absolute",
      top: "0",
      left: "0",
      width: "0",
      height: "0",
      display: "none",
    });
  }
  const endOfContent = doc.createElement("div");
  endOfContent.className = "endOfContent";
  container.append(endOfContent);
  container.onpointerdown = () => container.classList.add("selecting");
  container.onpointerup = () => container.classList.remove("selecting");

  const div = doc.querySelector(".annotationLayer") as HTMLDivElement;
  div.replaceChildren();
  const linkService = {
    goToDestination: () => {},
    getDestinationHash: (dest: unknown) => JSON.stringify(dest),
    addLinkAttributes: (link: HTMLAnchorElement, url: string) => {
      link.href = url;
    },
  };
  await new pdfjs.AnnotationLayer({
    page,
    viewport,
    div,
    linkService,
  } as any).render({
    annotations: await page.getAnnotations(),
    renderForms: false,
    viewport: viewport.clone({ dontFlip: true }),
    div,
    page,
    linkService,
  } as any);
};

const pageDocument = (width: number, height: number) =>
  URL.createObjectURL(
    new Blob(
      [
        `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=${width}, height=${height}">
<style>
html, body { margin: 0; padding: 0; }
:root {
  --user-unit: 1;
  --total-scale-factor: calc(var(--scale-factor) * var(--user-unit));
  --scale-round-x: 1px;
  --scale-round-y: 1px;
}
${viewerCSS}
</style>
<div id="canvas"></div>
<div class="textLayer"></div>
<div class="annotationLayer"></div>
<div class="noteLayer" style="position:absolute;inset:0;pointer-events:none"></div>`,
      ],
      { type: "text/html" }
    )
  );

/**
 * A page's text as a document, in reading order, so foliate-js can search
 * PDFs like other books. Lines are joined with spaces.
 */
export const pageTextDocument = (
  items: { str?: string; hasEOL?: boolean }[]
) => {
  const doc = document.implementation.createHTMLDocument("");
  const p = doc.createElement("p");
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    if (item.str) p.append(doc.createTextNode(item.str));
    if (item.hasEOL) p.append(doc.createTextNode(" "));
  }
  doc.body.append(p);
  return doc;
};

const pageText = async (pdf: PDFDocumentProxy, index: number) => {
  const page = await pdf.getPage(index + 1);
  const content = await page.getTextContent();
  return pageTextDocument(
    content.items as { str?: string; hasEOL?: boolean }[]
  );
};

const makeTOCItem = (item: any): any => ({
  label: item.title,
  href: JSON.stringify(item.dest),
  subitems: item.items?.length ? item.items.map(makeTOCItem) : null,
});

const pageIndexOf = async (pdf: PDFDocumentProxy, href: string) => {
  const parsed = JSON.parse(href);
  const dest =
    typeof parsed === "string" ? await pdf.getDestination(parsed) : parsed;
  if (!dest) return 0;
  return typeof dest[0] === "number" ? dest[0] : pdf.getPageIndex(dest[0]);
};

/** Opens a PDF as a foliate-js book. `password` comes from the book record. */
export const makePDF = async (
  data: ArrayBuffer,
  options: {
    password?: string;
    /** Called after a page is drawn (again), e.g. to draw highlights. */
    onPageRendered?: (index: number, doc: Document) => void;
  } = {}
): Promise<FoliateBook> => {
  const pdfjs = await loadPdfJs();
  const pdf = await openPDF(data, { password: options.password });
  const urls: string[] = [];
  const cache = new Map<number, { src: string; onZoom: Function }>();

  const book: FoliateBook = {
    rendition: { layout: "pre-paginated" },
    metadata: await getPdfMetadata(pdf),
    toc: ((await pdf.getOutline()) ?? []).map(makeTOCItem),
    sections: Array.from({ length: pdf.numPages }, (_, i) => ({
      id: i,
      size: 1000,
      // The page's text, for search. Not drawn.
      createDocument: () => pageText(pdf, i),
      load: async () => {
        const cached = cache.get(i);
        if (cached) return cached;
        const page = await pdf.getPage(i + 1);
        const viewport = page.getViewport({ scale: 1 });
        const src = pageDocument(viewport.width, viewport.height);
        urls.push(src);
        const section = {
          src,
          onZoom: ({ doc, scale }: { doc: Document; scale: number }) =>
            render(pdfjs, page, doc, scale)
              .then(() => options.onPageRendered?.(i, doc))
              .catch((error) => {
                console.error("Failed to draw PDF page", i + 1, error);
              }),
        };
        cache.set(i, section);
        return section;
      },
    })),
    isExternal: (uri: string) => /^\w+:/i.test(uri),
    resolveHref: async (href: string) => ({
      index: await pageIndexOf(pdf, href),
    }),
    splitTOCHref: async (href: string) => [await pageIndexOf(pdf, href), null],
    getTOCFragment: (doc: Document) => doc.documentElement,
    destroy: () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      pdf.destroy();
    },
  };
  return book;
};
