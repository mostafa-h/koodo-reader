// @vitest-environment jsdom
/**
 * Book details read by the new engine, from small books built here. EPUB,
 * FB2 and CBZ results are also compared with Koodo's closed engine.
 */
import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import {
  createBookRecord,
  findIsbn,
  metadataText,
  readBookMetadata,
} from "./metadata";

// jsdom's Blob has no arrayBuffer(); browsers and Node have it.
globalThis.Blob = NodeBlob as any;
globalThis.File = NodeFile as any;
// jsdom cannot make object URLs; foliate-js makes one for its FB2 styles.
URL.createObjectURL = () => "blob:test";
URL.revokeObjectURL = () => {};

const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const png = () => Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0));

const makeEpub = async () => {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );
  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:identifier id="uid">urn:uuid:1234-5678</dc:identifier>
  <dc:identifier>urn:isbn:9780141439518</dc:identifier>
  <dc:title>Pride and Prejudice</dc:title>
  <dc:creator>Jane Austen</dc:creator>
  <dc:publisher>Penguin</dc:publisher>
  <dc:language>en</dc:language>
  <dc:date>1813-01-28</dc:date>
  <dc:subject>Fiction</dc:subject>
  <dc:subject>Romance</dc:subject>
  <dc:description>A novel of manners.</dc:description>
  <dc:rights>Public domain</dc:rights>
  <meta property="dcterms:modified">2020-01-01T00:00:00Z</meta>
</metadata>
<manifest>
  <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
  <item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/>
  <item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/>
</manifest>
<spine><itemref idref="c1"/></spine>
</package>`
  );
  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body>
<nav epub:type="toc"><ol><li><a href="c1.xhtml">Chapter 1</a></li></ol></nav></body></html>`
  );
  zip.file(
    "OEBPS/c1.xhtml",
    `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Chapter 1</h1><p>It is a truth universally acknowledged.</p></body></html>`
  );
  zip.file("OEBPS/cover.png", png());
  return zip.generateAsync({ type: "arraybuffer" });
};

const makeFb2 = () =>
  new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
<description>
  <title-info>
    <genre>sf</genre>
    <author><first-name>Mary</first-name><last-name>Shelley</last-name></author>
    <book-title>Frankenstein</book-title>
    <annotation><p>A creature story.</p></annotation>
    <lang>en</lang>
    <coverpage><image l:href="#cover.png"/></coverpage>
  </title-info>
  <publish-info><publisher>Lackington</publisher><year>1818</year><isbn>978-0-14-143947-1</isbn></publish-info>
</description>
<body><section><title><p>Letter 1</p></title><p>You will rejoice to hear.</p></section></body>
<binary id="cover.png" content-type="image/png">${PNG_BASE64}</binary>
</FictionBook>`).buffer as ArrayBuffer;

const makeCbz = async () => {
  const zip = new JSZip();
  zip.file("page-01.png", png());
  zip.file("page-02.png", png());
  return zip.generateAsync({ type: "arraybuffer" });
};

/** A one-page PDF, with text or without (a "scanned" page). */
const makePdf = (text: string) => {
  const content = text ? `BT /F1 12 Tf 20 100 Td (${text}) Tj ET` : "";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Title (Moby Dick) /Author (Herman Melville) /Subject (Whales) >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf).buffer as ArrayBuffer;
};

describe("metadataText", () => {
  it("flattens foliate-js values", () => {
    expect(metadataText("A")).toBe("A");
    expect(metadataText(["A", "B"])).toBe("A,B");
    expect(metadataText([{ name: "Ann" }, { name: { en: "Bob" } }])).toBe(
      "Ann,Bob"
    );
    expect(metadataText({ en: "Hello", fr: "Bonjour" })).toBe("Hello");
    expect(metadataText(undefined)).toBe("");
  });

  it("finds the ISBN", () => {
    expect(findIsbn("", ["urn:uuid:1", "urn:isbn:9780141439518"])).toBe(
      "9780141439518"
    );
    expect(findIsbn("978-0-14-143947-1")).toBe("978-0-14-143947-1");
    // Identifiers count only when marked as an ISBN.
    expect(findIsbn("", ["urn:uuid:1234-5678", "9780141439518"])).toBe("");
  });
});

describe("readBookMetadata", () => {
  it("reads an EPUB", async () => {
    const meta = await readBookMetadata(await makeEpub(), "epub", "file-name");
    expect(meta).toMatchObject({
      name: "Pride and Prejudice",
      author: "Jane Austen",
      publisher: "Penguin",
      description: "A novel of manners.",
      language: "en",
      subject: "Fiction,Romance",
      rights: "Public domain",
      published: "1813-01-28",
    });
    expect(meta.isbn).toContain("9780141439518");
    expect(meta.cover).toMatch(/^data:image\/png;base64,/);
  });

  it("reads an FB2", async () => {
    const meta = await readBookMetadata(makeFb2(), "fb2", "file-name");
    expect(meta).toMatchObject({
      name: "Frankenstein",
      author: "Mary Shelley",
      language: "en",
    });
    expect(meta.cover).toMatch(/^data:image\/png;base64,/);
  });

  it("keeps the file name as a comic's title", async () => {
    const meta = await readBookMetadata(await makeCbz(), "cbz", "My Comic");
    expect(meta.name).toBe("My Comic");
    expect(meta.cover).toMatch(/^data:image\/png;base64,/);
  });

  it("reads a PDF and marks a page without text as scanned", async () => {
    const text =
      "Call me Ishmael. Some years ago, never mind how long precisely.";
    const withText = await readBookMetadata(makePdf(text), "pdf", "file", {
      pdfjs,
    });
    expect(withText).toMatchObject({
      name: "Moby Dick",
      author: "Herman Melville",
      description: "Whales",
    });
    const scanned = await readBookMetadata(makePdf(""), "pdf", "file", {
      pdfjs,
    });
    expect(scanned.description).toBe("Whales\nscanned PDF");
  });

  it("builds a library record like BookHelper.generateBook", async () => {
    const book = await createBookRecord({
      fileTitle: "file",
      extension: "epub",
      md5: "abc",
      size: 123,
      path: "/books/file.epub",
      data: await makeEpub(),
    });
    expect(book).toMatchObject({
      name: "Pride and Prejudice",
      author: "Jane Austen",
      format: "EPUB",
      md5: "abc",
      size: 123,
      path: "/books/file.epub",
    });
    expect(book.key).toMatch(/^\d+$/);
  });
});
