/**
 * Opens a book file with foliate-js (EPUB, MOBI/AZW/AZW3, FB2/FBZ, CBZ).
 *
 * The same steps as foliate-js's own `makeBook` in view.js, without
 * importing view.js, which defines the <foliate-view> element as soon as it
 * loads. PDF is handled by ./pdf.ts.
 */

/** The parts of a foliate-js book this app uses. */
export interface FoliateBook {
  metadata?: Record<string, any>;
  sections?: any[];
  toc?: any[];
  getCover?: () => Promise<Blob | null> | Blob | null;
  [key: string]: any;
}

export class UnsupportedBookError extends Error {}

const startsWith = async (file: Blob, bytes: number[]) => {
  const head = new Uint8Array(await file.slice(0, bytes.length).arrayBuffer());
  return bytes.every((byte, index) => head[index] === byte);
};

/** ZIP files start with "PK\x03\x04". */
export const isZip = (file: Blob) => startsWith(file, [0x50, 0x4b, 0x03, 0x04]);
/** PDF files start with "%PDF-". */
export const isPDF = (file: Blob) => startsWith(file, [0x25, 0x50, 0x44, 0x46, 0x2d]);

const makeZipLoader = async (file: Blob) => {
  const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await import(
    "./foliate/vendor/zip.js"
  );
  configure({ useWebWorkers: false });
  const reader = new ZipReader(new BlobReader(file));
  const entries: any[] = await reader.getEntries();
  const map = new Map(entries.map((entry: any) => [entry.filename, entry]));
  const load =
    (read: (entry: any, ...args: any[]) => any) =>
    (name: string, ...args: any[]) =>
      map.has(name) ? read(map.get(name), ...args) : null;
  return {
    entries,
    loadText: load((entry) => entry.getData(new TextWriter())),
    loadBlob: load((entry, type) => entry.getData(new BlobWriter(type))),
    getSize: (name: string) => (map.get(name) as any)?.uncompressedSize ?? 0,
  };
};

/**
 * Opens a book from its bytes. `fileName` decides between look-alike
 * formats (a CBZ and an EPUB are both ZIP files).
 */
export const openBook = async (
  data: ArrayBuffer | Blob,
  fileName: string
): Promise<FoliateBook> => {
  const lowerName = fileName.toLowerCase();
  const file = data instanceof Blob ? data : new Blob([data]);
  if (!file.size) throw new UnsupportedBookError("The file is empty");

  if (await isZip(file)) {
    const loader = await makeZipLoader(file);
    if (lowerName.endsWith(".cbz")) {
      const { makeComicBook } = await import("./foliate/comic-book.js");
      return makeComicBook(loader, { name: fileName });
    }
    if (lowerName.endsWith(".fbz") || lowerName.endsWith(".fb2.zip")) {
      const { makeFB2 } = await import("./foliate/fb2.js");
      const entry =
        loader.entries.find((item: any) => item.filename.endsWith(".fb2")) ??
        loader.entries[0];
      return makeFB2(await loader.loadBlob(entry.filename));
    }
    const { EPUB } = await import("./foliate/epub.js");
    // `sha1` is left out: foliate-js then uses the browser's Web Crypto.
    return new (EPUB as any)(loader).init();
  }
  if (await isPDF(file)) {
    throw new UnsupportedBookError("Open PDF files with openPDF");
  }
  const { isMOBI, MOBI } = await import("./foliate/mobi.js");
  if (await isMOBI(file)) {
    const fflate = await import("./foliate/vendor/fflate.js");
    return new MOBI({ unzlib: fflate.unzlibSync }).open(file);
  }
  if (lowerName.endsWith(".fb2")) {
    const { makeFB2 } = await import("./foliate/fb2.js");
    return makeFB2(file);
  }
  throw new UnsupportedBookError("File type not supported");
};
