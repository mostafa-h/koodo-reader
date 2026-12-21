/**
 * Plain documents as books for the new reader: TXT, Markdown, HTML and
 * DOCX are turned into HTML, split into chapters at their headings, and
 * given a contents list, in the shape foliate-js expects of a book (the
 * same shape as its FB2 module).
 *
 * Book pages are same-origin frames, so markup from a file is cleaned
 * (DOMPurify) and every page carries the Content-Security-Policy that
 * blocks scripts.
 */
import type { FoliateBook } from "./openBook";

/** The policy every page gets (as in ./openBook.ts). */
const CSP =
  "script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

/** Sections larger than this many characters of text are split up. */
const MAX_SECTION_TEXT = 120_000;

export interface DocumentInfo {
  title?: string;
  author?: string;
  language?: string;
  description?: string;
  publisher?: string;
  published?: string;
}

// ---------------------------------------------------------------- text

/**
 * Decodes a text file: byte-order marks first, then UTF-8 when the bytes
 * are valid UTF-8, then the stored or guessed charset.
 */
export const decodeText = async (
  data: ArrayBuffer | Uint8Array,
  charset?: string
): Promise<string> => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const decode = (encoding: string, fatal = false) =>
    new TextDecoder(encoding, { fatal }).decode(bytes);
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
    return decode("utf-8").replace(/^\uFEFF/, "");
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return decode("utf-16le");
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return decode("utf-16be");
  try {
    return decode("utf-8", true);
  } catch {
    // Not UTF-8.
  }
  const candidates: string[] = [];
  if (charset) candidates.push(charset);
  try {
    const { detect } = await import("chardet");
    const guess = detect(bytes.subarray(0, 256 * 1024));
    if (guess) candidates.push(guess);
  } catch {
    // No guess.
  }
  candidates.push("windows-1252");
  const usable = candidates
    .map((e) => (e.toLowerCase() === "gb2312" ? "gb18030" : e))
    .filter((e) => !/^utf-?8$/i.test(e));
  // Strictly first, so a wrong guess gives way to the next one.
  for (const fatal of [true, false])
    for (const encoding of usable) {
      try {
        return decode(encoding, fatal);
      } catch {
        // Unknown to this browser, or not this encoding.
      }
    }
  return decode("utf-8");
};

const escapeHTML = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!
  );

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]/;

/** A line that is a chapter heading on its own. */
const HEADING_LINE = [
  // Chapter 1, CHAPTER XII. The Title, Part Two, Book III, Volume 2
  /^(chapter|chap\.|part|book|volume|vol\.|section|letter|canto|act)\s+([0-9]+|[ivxlcdm]+|the\s+\w+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|twenty[\w-]*|thirty[\w-]*|forty[\w-]*|fifty[\w-]*|first|second|third|fourth|fifth|last|final)\b[\s.:\-—–]*.{0,70}$/i,
  /^(prologue|epilogue|preface|foreword|afterword|introduction|appendix|conclusion|interlude)\b[\s.:\-—–]*.{0,70}$/i,
  // 第一章 标题, 第12回, 第三卷
  /^第\s*[0-9０-９零〇一二两三四五六七八九十百千万]+\s*[章节回卷部篇集幕話话]([\s:：、.．].{0,40}|.{0,30})$/,
  // Roman or arabic numeral alone: "IV", "12."
  /^([ivxlcdm]{1,7}|[0-9]{1,3})\.?$/i,
];

const isHeadingLine = (line: string) =>
  line.length <= 80 && HEADING_LINE.some((re) => re.test(line));

/**
 * Turns plain text into HTML: chapter headings found by their usual
 * wording become <h2>, the rest paragraphs. Text with blank lines between
 * paragraphs has its wrapped lines joined; otherwise each line is a
 * paragraph.
 */
export const textToHTML = (text: string) => {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blank = lines.filter((l) => !l.trim()).length;
  const blocks: string[][] = [];
  const byBlankLines = blank >= lines.length * 0.05 && blank >= 3;
  if (byBlankLines) {
    let block: string[] = [];
    for (const line of lines) {
      if (line.trim()) block.push(line.trim());
      else if (block.length) {
        blocks.push(block);
        block = [];
      }
    }
    if (block.length) blocks.push(block);
  } else {
    for (const line of lines) if (line.trim()) blocks.push([line.trim()]);
  }
  // Headings count only when a few are found, so a stray "I" or "12" in
  // the text is not taken for one.
  const headingAt = blocks.map(
    (b) => (b.length === 1 || b.length === 2) && isHeadingLine(b[0])
  );
  const useHeadings = headingAt.filter(Boolean).length >= 2;
  const out: string[] = [];
  blocks.forEach((block, i) => {
    if (useHeadings && headingAt[i]) {
      // "CHAPTER I." followed by its title on the next line.
      const title = block.join(" — ");
      out.push(`<h2>${escapeHTML(title)}</h2>`);
      return;
    }
    const joined = block.reduce(
      (acc, line) =>
        !acc
          ? line
          : CJK.test(acc.slice(-1)) || CJK.test(line[0])
            ? acc + line
            : `${acc} ${line}`,
      ""
    );
    out.push(`<p>${escapeHTML(joined)}</p>`);
  });
  return out.join("\n");
};

/** A rough language from the letters used, for voices and direction. */
export const guessLanguage = (text: string) => {
  const sample = text.slice(0, 20000);
  const count = (re: RegExp) => (sample.match(re) ?? []).length;
  const letters = Math.max(1, count(/\p{L}/gu));
  const share = (re: RegExp) => count(re) / letters;
  if (share(/[\u3040-\u30ff]/g) > 0.05) return "ja";
  if (share(/[\uac00-\ud7af]/g) > 0.2) return "ko";
  if (share(/[\u3400-\u9fff]/g) > 0.2) return "zh";
  if (share(/[\u0600-\u06ff]/g) > 0.3)
    return share(/[پچژگک]/g) > 0.005 ? "fa" : "ar";
  if (share(/[\u0590-\u05ff]/g) > 0.3) return "he";
  if (share(/[\u0400-\u04ff]/g) > 0.3) return "ru";
  if (share(/[\u0370-\u03ff]/g) > 0.3) return "el";
  return "";
};

const RTL = ["ar", "fa", "he", "ur", "yi", "ps", "sd", "ug", "ckb", "dv"];
const isRTL = (language: string) =>
  RTL.includes(language.toLowerCase().split(/[-_]/)[0]);

// ---------------------------------------------------------------- cleaning

/** Removes anything active or remote from a file's markup. */
export const cleanHTML = async (html: string) => {
  const { default: DOMPurify } = await import("dompurify");
  const purify = DOMPurify(window);
  purify.addHook("afterSanitizeAttributes", (node: Element) => {
    // Pictures come only from the file itself (data: URLs): remote ones
    // would be fetched while reading, and relative ones point nowhere.
    for (const name of ["src", "srcset", "poster", "background"]) {
      const value = node.getAttribute?.(name);
      if (
        value !== null &&
        value !== undefined &&
        !/^data:image\//i.test(value)
      )
        node.removeAttribute(name);
    }
    if (node.tagName === "IMG" && !node.getAttribute("src")) node.remove();
    // Links to other places open outside the book.
    const href = node.getAttribute?.("href");
    if (href && !/^(#|https?:|mailto:)/i.test(href))
      node.removeAttribute("href");
  });
  return purify.sanitize(html, {
    FORBID_TAGS: [
      "style",
      "link",
      "meta",
      "base",
      "form",
      "input",
      "button",
      "select",
      "textarea",
      "iframe",
      "frame",
      "object",
      "embed",
      "video",
      "audio",
      "source",
      "track",
      "canvas",
      "template",
    ],
    FORBID_ATTR: ["style", "class"],
    ALLOW_DATA_ATTR: false,
  }) as string;
};

// ---------------------------------------------------------------- book

const PAGE_CSS = `
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; overflow-wrap: break-word; }
img, svg { max-width: 100%; height: auto; }
pre { white-space: pre-wrap; }
table { border-collapse: collapse; max-width: 100%; }
td, th { border: 1px solid rgba(128,128,128,.4); padding: .25em .5em; vertical-align: top; }
h1, h2, h3 { line-height: 1.25; }
blockquote { margin-inline: 1.5em; }
`;

const page = (body: string, title: string, language: string) =>
  "<!DOCTYPE html>" +
  `<html${language ? ` lang="${escapeHTML(language)}"` : ""}${isRTL(language) ? ' dir="rtl"' : ""}>` +
  `<head><meta charset="utf-8"/>` +
  `<meta http-equiv="Content-Security-Policy" content="${CSP}"/>` +
  `<title>${escapeHTML(title)}</title><style>${PAGE_CSS}</style></head>` +
  `<body>${body}</body></html>`;

const HEADINGS = ["H1", "H2", "H3", "H4", "H5", "H6"];

/** The element holding the content, past wrappers that hold only it. */
const contentRoot = (body: HTMLElement) => {
  let root: Element = body;
  for (;;) {
    const kids = Array.from(root.children);
    const text = Array.from(root.childNodes).some(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()
    );
    if (
      kids.length === 1 &&
      !text &&
      /^(DIV|ARTICLE|MAIN|SECTION)$/.test(kids[0].tagName)
    )
      root = kids[0];
    else return root;
  }
};

/** The heading a top-level element starts with, if any. */
const leadingHeading = (el: Element): Element | null => {
  if (HEADINGS.includes(el.tagName)) return el;
  if (/^(SECTION|ARTICLE|HEADER|DIV|HGROUP)$/.test(el.tagName)) {
    const first = el.firstElementChild;
    return first ? leadingHeading(first) : null;
  }
  return null;
};

/** The heading level the document's chapters use (1–6), or 0. */
const chapterLevel = (top: Element[]) => {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const el of top) {
    const h = leadingHeading(el);
    if (h) counts[HEADINGS.indexOf(h.tagName)]++;
  }
  // The first level used at least twice; a single heading above it is the
  // document's title.
  const level = counts.findIndex((n) => n >= 2);
  return level >= 0 ? level + 1 : 0;
};

const textLength = (el: Element) => el.textContent?.length ?? 0;

/**
 * Builds the book from cleaned HTML (the inside of <body>).
 */
export const makeDocumentBook = (
  html: string,
  info: DocumentInfo
): FoliateBook => {
  const doc = new DOMParser().parseFromString(
    `<!DOCTYPE html><html><body>${html}</body></html>`,
    "text/html"
  );
  const language =
    info.language || guessLanguage(doc.body.textContent ?? "") || "";
  const root = contentRoot(doc.body);
  // Loose text directly in the root becomes paragraphs.
  for (const node of Array.from(root.childNodes))
    if (node.nodeType === Node.TEXT_NODE && node.textContent!.trim()) {
      const p = doc.createElement("p");
      node.replaceWith(p);
      p.append(node);
    }
  const level = chapterLevel(Array.from(root.children));

  // Chapters: a new one at each chapter heading.
  const chapters: Element[][] = [];
  let current: Element[] = [];
  for (const el of Array.from(root.children)) {
    const h = leadingHeading(el);
    if (level && h && h.tagName === `H${level}` && current.length) {
      chapters.push(current);
      current = [];
    }
    current.push(el);
  }
  if (current.length || !chapters.length) chapters.push(current);

  // Long chapters are cut at block boundaries.
  const parts: Element[][] = [];
  chapters.forEach((els) => {
    let part: Element[] = [];
    let size = 0;
    for (const el of els) {
      if (part.length && size + textLength(el) > MAX_SECTION_TEXT) {
        parts.push(part);
        part = [];
        size = 0;
      }
      part.push(el);
      size += textLength(el);
    }
    parts.push(part);
  });

  // Ids for headings, and where each id lives.
  let next = 0;
  const idMap = new Map<string, number>();
  const toc: any[] = [];
  const urls: string[] = [];
  const title = info.title || "";
  const sections = parts.map((els, index) => {
    for (const el of els) {
      for (const node of [el, ...Array.from(el.querySelectorAll("[id]"))])
        if (node.id) idMap.set(node.id, index);
      const heads = [
        ...(HEADINGS.includes(el.tagName) ? [el] : []),
        ...Array.from(el.querySelectorAll("h1,h2,h3,h4,h5,h6")),
      ];
      for (const h of heads) {
        const n = HEADINGS.indexOf(h.tagName) + 1;
        // Contents: the chapter level and the level below it.
        const first = level || (n <= 3 ? n : 0);
        if (!first || n < first || n > first + 1) continue;
        const label = (h.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!label) continue;
        if (!h.id) h.id = `ebuck-h${next++}`;
        idMap.set(h.id, index);
        const item = { label, href: `${index}#${h.id}`, subitems: null as any };
        if (n === first || !toc.length) toc.push(item);
        else (toc[toc.length - 1].subitems ??= []).push(item);
      }
    }
    const body = els.map((el) => el.outerHTML).join("\n");
    const markup = page(body, title, language);
    const blob = new Blob([markup], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    urls.push(url);
    return {
      id: index,
      load: () => url,
      createDocument: () =>
        new DOMParser().parseFromString(markup, "text/html"),
      // Picture data would count as text otherwise.
      size: Math.max(
        1,
        blob.size -
          els
            .flatMap((el) => Array.from(el.querySelectorAll("img[src]")))
            .reduce((n, img) => n + (img.getAttribute("src")?.length ?? 0), 0)
      ),
      linear: "yes",
    };
  });

  const book: FoliateBook = {
    metadata: {
      title: info.title ?? "",
      author: info.author ?? "",
      language,
      description: info.description ?? "",
      publisher: info.publisher ?? "",
      published: info.published ?? "",
    },
    dir: isRTL(language) ? "rtl" : "ltr",
    rendition: { layout: "reflowable" },
    sections,
    toc,
    getCover: () => null,
    resolveHref: (href: string) => {
      const [a, b] = href.split("#");
      if (a && /^\d+$/.test(a))
        return {
          index: Number(a),
          anchor: (d: Document) => (b ? d.getElementById(b) : null),
        };
      const index = idMap.get(b);
      return index === undefined
        ? null
        : { index, anchor: (d: Document) => d.getElementById(b) };
    },
    splitTOCHref: (href: string) => {
      const [a, b] = (href ?? "").split("#");
      return [Number(a), b];
    },
    getTOCFragment: (d: Document, id: string) => d.getElementById(id),
    isExternal: (uri: string) => /^\w+:/i.test(uri),
    destroy: () => {
      for (const url of urls) URL.revokeObjectURL(url);
    },
  };
  return book;
};

// ---------------------------------------------------------------- formats

/** YAML front matter's title, author and language, and the rest. */
const frontMatter = (text: string) => {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n(---|\.\.\.)\r?\n/);
  if (!m) return { info: {} as DocumentInfo, body: text };
  const field = (name: string) =>
    m[1]
      .match(new RegExp(`^${name}:\\s*(.+)$`, "mi"))?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, "");
  return {
    info: {
      title: field("title"),
      author: field("author"),
      language: field("lang") || field("language"),
      description: field("description"),
    },
    body: text.slice(m[0].length),
  };
};

export const openText = async (data: ArrayBuffer, charset?: string) => {
  const text = await decodeText(data, charset);
  return makeDocumentBook(textToHTML(text), {});
};

export const openMarkdown = async (data: ArrayBuffer) => {
  const { info, body } = frontMatter(await decodeText(data));
  const { marked } = await import("marked");
  const html = await marked.parse(body, { gfm: true });
  return makeDocumentBook(await cleanHTML(html), info);
};

export const openHTML = async (data: ArrayBuffer, charset?: string) => {
  const bytes = new Uint8Array(data);
  // A charset named in the file wins over guessing.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096));
  const declared = head.match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)/i)?.[1];
  let text: string;
  try {
    text =
      declared && !/^utf-?8$/i.test(declared)
        ? new TextDecoder(declared).decode(bytes)
        : await decodeText(bytes, charset);
  } catch {
    text = await decodeText(bytes, charset);
  }
  const doc = new DOMParser().parseFromString(text, "text/html");
  const meta = (name: string) =>
    doc.querySelector(`meta[name="${name}" i]`)?.getAttribute("content") ?? "";
  return makeDocumentBook(await cleanHTML(doc.body?.innerHTML ?? ""), {
    title: doc.title.trim(),
    author: meta("author") || meta("dc.creator"),
    description: meta("description"),
    language: doc.documentElement.getAttribute("lang") ?? "",
  });
};

/** Title, author and language from a DOCX's docProps/core.xml. */
const docxInfo = async (data: ArrayBuffer): Promise<DocumentInfo> => {
  try {
    const { configure, ZipReader, BlobReader, TextWriter } =
      await import("./foliate/vendor/zip.js");
    configure({ useWebWorkers: false });
    const reader = new ZipReader(new BlobReader(new Blob([data])));
    const entry = (await reader.getEntries()).find(
      (e: any) => e.filename === "docProps/core.xml"
    );
    const xml: string = entry
      ? await (entry as any).getData(new TextWriter())
      : "";
    await reader.close();
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const tag = (name: string) =>
      doc.getElementsByTagName(name)[0]?.textContent?.trim() ?? "";
    return {
      title: tag("dc:title"),
      author: tag("dc:creator"),
      language: tag("dc:language"),
      description: tag("dc:description"),
    };
  } catch {
    return {};
  }
};

export const openDocx = async (data: ArrayBuffer) => {
  // @ts-ignore: the browser build has no types.
  const mod: any = await import("mammoth/mammoth.browser.min.js");
  const mammoth = mod.default ?? mod;
  const result = await mammoth.convertToHtml({ arrayBuffer: data });
  return makeDocumentBook(await cleanHTML(result.value), await docxInfo(data));
};

/** File types this module opens, by extension. */
export const DOCUMENT_FORMATS = [
  "txt",
  "md",
  "markdown",
  "html",
  "htm",
  "xhtml",
  "docx",
];

export const openDocument = (
  data: ArrayBuffer,
  fileName: string,
  charset?: string
): Promise<FoliateBook> | null => {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "txt") return openText(data, charset);
  if (ext === "md" || ext === "markdown") return openMarkdown(data);
  if (ext === "html" || ext === "htm" || ext === "xhtml")
    return openHTML(data, charset);
  if (ext === "docx") return openDocx(data);
  return null;
};
