/**
 * Book covers. Inside the app a cover is part of the book's record, as a data
 * URL; in a library folder it is the file cover/<key>.<image type>.
 */
import type Book from "../../models/Book";
import DatabaseService, { isFolderMode } from "../storage/databaseService";
import { imageType, makeDataUrl, readDataUrl, typeEnding } from "./dataUrl";
import {
  deleteNamedFiles,
  filesNamed,
  LocalFileManager,
  saveNamedFile,
} from "./localFile";

const FOLDER = "cover";

/** The first bytes of picture files, in base64. */
const SIGNATURES: [start: string, type: string][] = [
  ["iVBORw0KGgo", "png"],
  ["/9j/", "jpeg"],
  ["R0lGOD", "gif"],
  ["Qk", "bmp"],
  ["SUkqA", "tiff"],
  ["TU0AK", "tiff"],
  ["UklGR", "webp"],
  ["AAABAA", "ico"],
];

const findFile = async (key: string) => (await filesNamed(key, FOLDER))[0];

type BookWithCover = Pick<Book, "key" | "cover">;

class CoverUtil {
  /** An address to show the cover from, or "". */
  static async getCover(book?: BookWithCover | null): Promise<string> {
    if (!book) return "";
    if (isFolderMode()) {
      const file = await findFile(book.key);
      const data = file && (await LocalFileManager.readFile(file, FOLDER));
      if (data)
        return URL.createObjectURL(new Blob([data], { type: imageType(file) }));
    }
    return book.cover || "";
  }

  static async isCoverExist(book?: BookWithCover | null): Promise<boolean> {
    if (!book) return false;
    if (isFolderMode() && (await findFile(book.key))) return true;
    return !!book.cover;
  }

  /** Stores a new cover as a file. Fails when it could not be written. */
  static async addCover(book: BookWithCover): Promise<void> {
    if (!isFolderMode() || !book.cover) return;
    const { arrayBuffer, extension } = await this.convertCoverBase64(
      book.cover
    );
    await saveNamedFile(book.key, extension, arrayBuffer, FOLDER);
  }

  /** Puts covers into the records of books: file name → data URL. */
  static async saveCovers(covers: Map<string, string>): Promise<void> {
    if (!covers.size) return;
    const byKey = new Map(
      [...covers].map(([name, url]) => [name.split(".")[0], url])
    );
    await DatabaseService.changeRecords(
      "books",
      (book) => {
        const cover = byKey.get(book.key);
        return cover ? { ...book, cover } : null;
      },
      false
    );
  }

  static saveCover(fileName: string, dataUrl: string): Promise<void> {
    return this.saveCovers(new Map([[fileName, dataUrl]]));
  }

  static async deleteCover(key: string): Promise<void> {
    if (isFolderMode()) await deleteNamedFiles(key, FOLDER);
  }

  static async convertCoverBase64(
    url: string
  ): Promise<{ arrayBuffer: ArrayBuffer; extension: string }> {
    let content = readDataUrl(url);
    if (!content && /^(blob|http)/.test(url)) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Cover: ${response.status}`);
      const blob = await response.blob();
      content = { type: blob.type, data: await blob.arrayBuffer() };
    }
    if (!content) throw new Error("Not a picture");
    let extension = typeEnding(content.type);
    // Some covers come without a proper type.
    if (!content.type.startsWith("image/") || !extension) {
      const sniffed = this.base64ToFileType(
        makeDataUrl("", content.data.slice(0, 12)).split(",")[1]
      );
      extension = sniffed === "unknown" ? "jpeg" : sniffed;
    }
    return {
      arrayBuffer: content.data,
      extension: extension === "jpg" ? "jpeg" : extension,
    };
  }

  static base64ToFileType(url: string): string {
    const type = /^data:image\/([\w-]+)/i.exec(url)?.[1];
    if (type) return type.toLowerCase();
    const start = url.slice(url.startsWith("data:") ? url.indexOf(",") + 1 : 0);
    return (
      SIGNATURES.find(([bytes]) => start.startsWith(bytes))?.[1] || "unknown"
    );
  }

  static async blobToBase64(blob: Blob): Promise<string> {
    return makeDataUrl(
      blob.type || "application/octet-stream",
      await blob.arrayBuffer()
    );
  }
}

export default CoverUtil;
