/**
 * Opens a book file with foliate-js (EPUB, MOBI/AZW/AZW3, FB2/FBZ, CBZ),
 * and TXT, Markdown, HTML and DOCX through ./documentBook.ts.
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
export const isPDF = (file: Blob) =>
  startsWith(file, [0x25, 0x50, 0x44, 0x46, 0x2d]);

const makeZipLoader = async (file: Blob) => {
  const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } =
    await import("./foliate/vendor/zip.js");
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

/** Blocks scripts, plugins and <base> in a book page. */
const CSP_META =
  '<meta http-equiv="Content-Security-Policy" ' +
  "content=\"script-src 'none'; object-src 'none'; base-uri 'none'\"/>";

const HTML_TYPES = ["application/xhtml+xml", "text/html"];

/** Adds the Content-Security-Policy to an (X)HTML page. */
export const addContentSecurityPolicy = (markup: string) => {
  const head = markup.match(/<head(\s[^>]*)?>/i);
  if (head) {
    const at = head.index! + head[0].length;
    return markup.slice(0, at) + CSP_META + markup.slice(at);
  }
  const html = markup.match(/<html(\s[^>]*)?>/i);
  if (html) {
    const at = html.index! + html[0].length;
    return `${markup.slice(0, at)}<head>${CSP_META}</head>${markup.slice(at)}`;
  }
  return CSP_META + markup;
};

/** Removes scripts and event-handler attributes from an SVG page. */
const stripSvgScripts = (markup: string) =>
  markup
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script[^>]*\/>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "");

/**
 * Keeps book scripts from running. Book pages are same-origin frames, so a
 * script in a book could otherwise reach the app's data. Frames already
 * get no script permission outside WebKit (see foliate/paginator.js); this
 * covers WebKit for the formats that let pages be rewritten (EPUB, KF8).
 */
const secure = (book: FoliateBook) => {
  const target: EventTarget | undefined = book.transformTarget;
  target?.addEventListener("data", (event) => {
    const detail = (event as CustomEvent).detail;
    const type = String(detail.type || "");
    if (HTML_TYPES.includes(type)) {
      detail.data = Promise.resolve(detail.data).then((data) =>
        typeof data === "string" ? addContentSecurityPolicy(data) : data
      );
    } else if (type === "image/svg+xml") {
      detail.data = Promise.resolve(detail.data).then((data) =>
        typeof data === "string" ? stripSvgScripts(data) : data
      );
    }
  });
  return book;
};

/**
 * Opens a book from its bytes. `fileName` decides between look-alike
 * formats (a CBZ and an EPUB are both ZIP files).
 */
export const openBook = async (
  data: ArrayBuffer | Blob,
  fileName: string,
  options: { charset?: string } = {}
): Promise<FoliateBook> => {
  const lowerName = fileName.toLowerCase();
  const file = data instanceof Blob ? data : new Blob([data]);
  if (!file.size) throw new UnsupportedBookError("The file is empty");

  if (await isZip(file)) {
    if (lowerName.endsWith(".docx")) {
      const { openDocx } = await import("./documentBook");
      return openDocx(await file.arrayBuffer());
    }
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
    return secure(await new (EPUB as any)(loader).init());
  }
  if (await isPDF(file)) {
    throw new UnsupportedBookError("Open PDF files with openPDF");
  }
  const { isMOBI, MOBI } = await import("./foliate/mobi.js");
  if (await isMOBI(file)) {
    const fflate = await import("./foliate/vendor/fflate.js");
    return secure(await new MOBI({ unzlib: fflate.unzlibSync }).open(file));
  }
  if (lowerName.endsWith(".fb2")) {
    const { makeFB2 } = await import("./foliate/fb2.js");
    return makeFB2(file);
  }
  const { openDocument } = await import("./documentBook");
  const document = openDocument(
    await file.arrayBuffer(),
    lowerName,
    options.charset
  );
  if (document) return document;
  throw new UnsupportedBookError("File type not supported");
};
