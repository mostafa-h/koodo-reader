/**
 * PDF support through Mozilla's pdf.js (the pdfjs-dist package).
 *
 * Book details, the "scanned PDF" check and a cover image for importing.
 * Pages are shown by ./pdfBook.ts.
 */
import type { PDFDocumentProxy } from "pdfjs-dist";

export type PdfJs = typeof import("pdfjs-dist");

/**
 * Where pdf.js's character maps, standard fonts, image decoders and colour
 * profiles are served. The build copies them from pdfjs-dist
 * (see `pdfjsAssets` in vite.config.mts).
 */
export const pdfjsAssetUrl = (path: string) =>
  new URL(`lib/pdfjs-dist/${path}`, document.baseURI).href;

const assetOptions = () =>
  typeof document === "undefined"
    ? {}
    : {
        cMapUrl: pdfjsAssetUrl("cmaps/"),
        standardFontDataUrl: pdfjsAssetUrl("standard_fonts/"),
        wasmUrl: pdfjsAssetUrl("wasm/"),
        iccUrl: pdfjsAssetUrl("iccs/"),
      };

let pdfjsPromise: Promise<PdfJs> | null = null;

/** Loads pdf.js once, with its worker served by Vite. */
export const loadPdfJs = (): Promise<PdfJs> => {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist");
      const { default: workerSrc } =
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
};

export class PdfPasswordError extends Error {
  /** True when a password was given but it was wrong. */
  incorrect: boolean;
  constructor(incorrect: boolean) {
    super(incorrect ? "Incorrect PDF password" : "This PDF needs a password");
    this.name = "PdfPasswordError";
    this.incorrect = incorrect;
  }
}

/** Opens a PDF. Pass `pdfjs` to use another build of pdf.js (tests). */
export const openPDF = async (
  data: ArrayBuffer,
  options: { password?: string; pdfjs?: PdfJs } = {}
): Promise<PDFDocumentProxy> => {
  const pdfjs = options.pdfjs ?? (await loadPdfJs());
  try {
    return await pdfjs.getDocument({
      // pdf.js takes ownership of the buffer, so give it a copy.
      data: new Uint8Array(data.slice(0)),
      password: options.password,
      isEvalSupported: false,
      // Tests pass their own pdf.js and have no served files.
      ...(options.pdfjs ? {} : assetOptions()),
    }).promise;
  } catch (error: any) {
    if (error?.name === "PasswordException") {
      throw new PdfPasswordError(
        error.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD
      );
    }
    throw error;
  }
};

/**
 * A PDF counts as scanned when its middle page has almost no text (under 45
 * characters), the same test Koodo used. Scanned PDFs are read with OCR.
 */
export const isScannedPDF = async (pdf: PDFDocumentProxy): Promise<boolean> => {
  if (pdf.numPages === 0) return false;
  const page = await pdf.getPage(Math.floor(pdf.numPages / 2) + 1);
  try {
    const content = await page.getTextContent();
    const characters = content.items.reduce(
      (sum, item: any) =>
        sum + (typeof item.str === "string" ? item.str.trim().length : 0),
      0
    );
    return characters < 45;
  } finally {
    page.cleanup();
  }
};

/** The book details pdf.js reads from the XMP metadata, else the info dictionary. */
export const getPdfMetadata = async (pdf: PDFDocumentProxy) => {
  const { metadata, info } = ((await pdf.getMetadata()) ?? {}) as {
    metadata: any;
    info: any;
  };
  const xmp = (key: string) => metadata?.get?.(key) ?? undefined;
  return {
    title: xmp("dc:title") ?? info?.Title,
    author: xmp("dc:creator") ?? info?.Author,
    contributor: xmp("dc:contributor"),
    description: xmp("dc:description") ?? info?.Subject,
    language: xmp("dc:language"),
    publisher: xmp("dc:publisher"),
    subject: xmp("dc:subject"),
    identifier: xmp("dc:identifier"),
    source: xmp("dc:source"),
    rights: xmp("dc:rights"),
  };
};

/** Renders the first page as a JPEG data URL, or "" where there is no canvas. */
export const renderPdfCover = async (
  pdf: PDFDocumentProxy,
  width = 400
): Promise<string> => {
  if (typeof document === "undefined" || pdf.numPages === 0) return "";
  const page = await pdf.getPage(1);
  try {
    const base = page.getViewport({ scale: 1 });
    // Capped at three times the width, for very tall first pages.
    const scale = Math.min(width / base.width, (width * 3) / base.height);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) return "";
    await page.render({ canvas, canvasContext: context, viewport } as any)
      .promise;
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch (error) {
    console.error("Failed to render the PDF cover:", error);
    return "";
  } finally {
    page.cleanup();
  }
};
