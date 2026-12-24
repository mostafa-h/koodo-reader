import { useEffect, useState } from "react";
import type Book from "../../models/Book";
import { ConfigService } from "../../utils/core";
import CoverUtil from "../../utils/file/coverUtil";

const findCover = async (book: Book): Promise<string> => {
  if (
    book.format?.toUpperCase() === "PDF" &&
    ConfigService.getReaderConfig("isDisablePDFCover") === "yes"
  )
    return "";
  if (!(await CoverUtil.isCoverExist(book))) return "";
  return CoverUtil.getCover(book);
};

/** The address of a book's cover: "" without one, null until it is known. */
export const useCover = (book: Book): string | null => {
  const [cover, setCover] = useState<string | null>(null);
  useEffect(() => {
    let isGone = false;
    let url = "";
    const release = () => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    };
    findCover(book)
      .catch((error) => {
        console.error("A cover could not be read", error);
        return "";
      })
      .then((found) => {
        url = found;
        if (isGone) return release();
        // A changed file under the same address would show its old picture.
        const isFile = !!found && !/^(data:|blob:|http)/.test(found);
        setCover(isFile ? `${found}?t=${Date.now()}` : found);
      });
    return () => {
      isGone = true;
      release();
    };
  }, [book]);
  return cover;
};
