/**
 * Reads a book's details (title, author, cover…) when it is imported.
 *
 * Open replacement for BookHelper.generateBook in Koodo's closed engine,
 * which builds on an older copy of foliate-js. The results are shaped the
 * same way, so books imported with either engine look the same.
 */
import Book from "../models/Book";
import { openBook, type FoliateBook } from "./openBook";
import {
  PdfPasswordError,
  getPdfMetadata,
  isScannedPDF,
  openPDF,
  renderPdfCover,
} from "./pdf";

/**
 * Asks for a PDF's password. `incorrect` is true after a wrong one.
 * Return "" or null to give up.
 */
export type AskPassword = (
  incorrect: boolean
) => Promise<string | null | undefined>;

export interface ReadOptions {
  password?: string;
  askPassword?: AskPassword;
  /** Another build of pdf.js (tests). */
  pdfjs?: any;
}

/** Opens a PDF, asking for its password until it opens or the user gives up. */
const openPdfAsking = async (data: ArrayBuffer, options: ReadOptions) => {
  let password = options.password || "";
  for (;;) {
    try {
      return {
        pdf: await openPDF(data, { password, pdfjs: options.pdfjs }),
        password,
      };
    } catch (error) {
      if (!(error instanceof PdfPasswordError) || !options.askPassword)
        throw error;
      password = (await options.askPassword(error.incorrect)) || "";
      if (!password) throw error;
    }
  }
};

export interface BookMetadata {
  name: string;
  author: string;
  description: string;
  publisher: string;
  /** A data URL, or "" when the book has no cover. */
  cover: string;
  published: string;
  modified: string;
  identifier: string;
  language: string;
  subject: string;
  rights: string;
  isbn: string;
  layout: string;
}

/** Formats the new engine reads; the rest still go through Koodo's engine. */
export const ENGINE_FORMATS = [
  "epub",
  "mobi",
  "azw",
  "azw3",
  "fb2",
  "fbz",
  "cbz",
  "pdf",
  "txt",
  "md",
  "html",
  "htm",
  "xhtml",
  "docx",
];
export const isEngineFormat = (extension: string) =>
  ENGINE_FORMATS.includes(extension.toLowerCase());

/** Comics keep the file name as their title, like Koodo did. */
const COVER_ONLY_FORMATS = ["cbz"];
/** Koodo's engine stores "reflowable" for these when no layout is given. */
const REFLOWABLE_DEFAULT = [
  "epub",
  "mobi",
  "azw",
  "azw3",
  "txt",
  "md",
  "html",
  "htm",
  "xhtml",
  "docx",
];

/**
 * Flattens foliate-js metadata values to text: strings stay, lists are
 * joined with commas, people become their names and language maps
 * ({ en: "…", fr: "…" }) give their first value.
 */
export const metadataText = (value: unknown): string => {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  if (Array.isArray(value))
    return value.map(metadataText).filter(Boolean).join(",");
  if (typeof value === "object") {
    const object = value as Record<string, unknown>;
    if ("name" in object) return metadataText(object.name);
    if ("value" in object) return metadataText(object.value);
    const first = Object.values(object)[0];
    return typeof first === "string" ? first : "";
  }
  return "";
};

/** An image's type from its first bytes, for blobs that come without one. */
const sniffImageType = (bytes: Uint8Array) => {
  const starts = (...head: number[]) =>
    head.every((byte, i) => bytes[i] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45
  ) {
    return "image/webp";
  }
  return "application/octet-stream";
};

const blobToDataURL = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type || sniffImageType(bytes)};base64,${btoa(binary)}`;
};

/**
 * The book's ISBN: its own ISBN field as written, or else an identifier in
 * the form "urn:isbn:…".
 */
export const findIsbn = (isbnField: unknown, identifiers: unknown[] = []) => {
  const own = metadataText(isbnField).trim();
  if (own) return own.replace(/^urn:isbn:/i, "");
  for (const value of identifiers) {
    const urn = metadataText(value)
      .trim()
      .match(/^urn:isbn:(.+)$/i);
    if (urn) return urn[1].trim();
  }
  return "";
};

/**
 * The first image of an EPUB, for books that declare no cover. Koodo's
 * engine does the same.
 */
const firstImage = async (book: FoliateBook): Promise<Blob | null> => {
  const item = book.resources?.manifest?.find((entry: any) =>
    entry.mediaType?.startsWith("image/")
  );
  if (!item || typeof book.loadBlob !== "function") return null;
  const blob = await book.loadBlob(item.href);
  return blob ? new Blob([blob], { type: item.mediaType }) : null;
};

const readCover = async (book: FoliateBook): Promise<string> => {
  try {
    const blob = (await book.getCover?.()) ?? (await firstImage(book));
    return blob ? await blobToDataURL(blob) : "";
  } catch (error) {
    console.error("Failed to read the cover:", error);
    return "";
  }
};

const fromFoliate = async (
  book: FoliateBook,
  fileTitle: string,
  format: string
) => {
  const coverOnly = COVER_ONLY_FORMATS.includes(format);
  const metadata = book.metadata ?? {};
  const cover = await readCover(book);
  if (coverOnly) return { ...emptyMetadata(fileTitle), cover };
  return {
    name: metadataText(metadata.title) || fileTitle,
    author: metadataText(metadata.author),
    description: metadataText(metadata.description),
    publisher: metadataText(metadata.publisher),
    cover,
    published: metadataText(metadata.published),
    modified: metadataText(metadata.modified),
    identifier: metadataText(metadata.identifier),
    language: metadataText(metadata.language) || "en",
    subject: metadataText(metadata.subject),
    rights: metadataText(metadata.rights),
    isbn: findIsbn(metadata.isbn, [
      metadata.identifier,
      ...(metadata.altIdentifier ?? []),
    ]),
    layout:
      metadataText(metadata.layout ?? book.rendition?.layout) ||
      (REFLOWABLE_DEFAULT.includes(format) ? "reflowable" : ""),
  };
};

const emptyMetadata = (name: string): BookMetadata => ({
  name,
  author: "",
  description: "",
  publisher: "",
  cover: "",
  published: "",
  modified: "",
  identifier: "",
  language: "",
  subject: "",
  rights: "",
  isbn: "",
  layout: "",
});

/**
 * Reads the details of a book. `fileTitle` (the file name without its
 * extension) is used when the book has no title of its own.
 */
export const readBookMetadata = async (
  data: ArrayBuffer,
  extension: string,
  fileTitle: string,
  options: ReadOptions = {}
): Promise<BookMetadata> => {
  const format = extension.toLowerCase();
  if (format === "pdf") {
    const { pdf, password } = await openPdfAsking(data, options);
    try {
      const metadata = await getPdfMetadata(pdf);
      const scanned = await isScannedPDF(pdf);
      // The reader looks for these notes to pick OCR and reuse the password.
      const description =
        metadataText(metadata.description) +
        (scanned ? "\nscanned PDF" : "") +
        (password ? `\nprotected PDF: #${password}#` : "");
      return {
        ...emptyMetadata(metadataText(metadata.title) || fileTitle),
        author: metadataText(metadata.author),
        description,
        publisher: metadataText(metadata.publisher),
        cover: await renderPdfCover(pdf),
        identifier: metadataText(metadata.identifier),
        language: metadataText(metadata.language) || "en",
        subject: metadataText(metadata.subject),
        rights: metadataText(metadata.rights),
      };
    } finally {
      await pdf.destroy();
    }
  }
  const book = await openBook(data, `${fileTitle}.${format}`);
  try {
    return await fromFoliate(book, fileTitle, format);
  } finally {
    book.destroy?.();
  }
};

/** Builds the library record for an imported book (BookHelper.generateBook). */
export const createBookRecord = async (params: {
  fileTitle: string;
  extension: string;
  md5: string;
  size: number;
  path: string;
  data: ArrayBuffer;
  password?: string;
  askPassword?: AskPassword;
}): Promise<Book> => {
  const meta = await readBookMetadata(
    params.data,
    params.extension,
    params.fileTitle,
    {
      password: params.password,
      askPassword: params.askPassword,
    }
  );
  return new Book(
    // A random tail keeps keys apart when several small books import in the same millisecond.
    `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    meta.name,
    meta.author,
    meta.description,
    params.md5,
    meta.cover,
    params.extension.toUpperCase(),
    meta.publisher,
    params.size,
    0,
    params.path,
    "",
    meta.published,
    meta.modified,
    meta.identifier,
    meta.language,
    meta.subject,
    meta.rights,
    meta.isbn,
    meta.layout
  );
};
