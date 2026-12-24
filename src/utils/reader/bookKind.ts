import type Book from "../../models/Book";
import { ConfigService } from "../core";

type AnyBook = Partial<Book> | null | undefined;

const REFLOWING = ["EPUB", "MOBI", "AZW3", "AZW", "UMD"];
const FIXED_PAGES = ["PPT", "PPTX", "XPS", "OXPS", "DJVU", "DJV", "OFD"];

/** A PDF shown as it is, not turned into flowing text. */
export const isReadingRawPDF = (book: AnyBook): boolean =>
  book?.format?.toUpperCase() === "PDF" &&
  !ConfigService.getAllListConfig("convertPDFBooks").includes(book.key);

/** Whether the book has pages of its own that can't flow. */
export const isPaginatedBook = (book: AnyBook): boolean => {
  const format = book?.format?.toUpperCase();
  if (!book || !format) return false;
  if (REFLOWING.includes(format)) return book.layout === "pre-paginated";
  return (
    isReadingRawPDF(book) ||
    format.startsWith("CB") ||
    FIXED_PAGES.includes(format)
  );
};

/** A PDF's password, kept in its description when it was imported. */
export const getPdfPassword = (book: AnyBook): string =>
  (book?.format?.toUpperCase() === "PDF" &&
    /protected PDF: #(.*?)#/.exec(book.description || "")?.[1]) ||
  "";
