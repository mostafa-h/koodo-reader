/**
 * A small made-up library for the comparison tests. Everything here is
 * synthetic; the odd characters are there on purpose.
 */
import JSZip from "jszip";
import { createHash } from "node:crypto";

export const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
// Fixed dates and no folder entries: the same bytes on every run.
const DAY = { date: new Date(NOW), createFolders: false };
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const GIF = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
// Only the first bytes matter here: nothing draws this one.
const JPEG = Buffer.concat([Buffer.from("ffd8ffe000104a46494600010100000100010000ffd9", "hex")]).toString("base64");
export const IMAGES = { png: `data:image/png;base64,${PNG}`, gif: `data:image/gif;base64,${GIF}`, jpeg: `data:image/jpeg;base64,${JPEG}` };

export const md5 = (data) => createHash("md5").update(data).digest("hex");

export const makeEpub = async (title, author, text) => {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { ...DAY, compression: "STORE" });
  zip.file("META-INF/container.xml", `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`, DAY);
  zip.file("c.opf", `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">urn:test:${md5(title)}</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator><dc:language>en</dc:language><dc:publisher>Test Press</dc:publisher><dc:description>Made for tests</dc:description><meta name="cover" content="cv"/></metadata><manifest><item id="cv" href="cover.png" media-type="image/png" properties="cover-image"/><item id="n" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>`, DAY);
  zip.file("cover.png", Buffer.from(PNG, "base64"), DAY);
  zip.file("nav.xhtml", `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>n</title></head><body><nav epub:type="toc"><ol><li><a href="a.xhtml">One</a></li></ol></nav></body></html>`, DAY);
  zip.file("a.xhtml", `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>One</title></head><body><h1>One</h1><p>${text}</p></body></html>`, DAY);
  return zip.generateAsync({ type: "nodebuffer" });
};

const book = (key, name, author, format, extra = {}) => ({
  key, name, author, description: "", md5: "", cover: "", format, publisher: "", size: 0, page: 0,
  path: `${name}.${format.toLowerCase()}`, charset: "", published: "", modified: "", identifier: "",
  language: "", subject: "", rights: "", isbn: "", layout: "", ...extra,
});
const note = (key, bookKey, extra) => ({
  key, bookKey, date: { year: 2025, month: 3, day: 7 }, chapter: "One", chapterIndex: 0, text: "Some text",
  cfi: '{"text":"Some text","percentage":"0.25","page":"1"}', range: '{"start":1,"end":5}', notes: "", percentage: "0.25", color: "background-#FEF3CD", tag: [], type: "text", ...extra,
});

export const makeLibrary = async () => {
  const files = {
    1700000000001: await makeEpub("Garden, Paths", "Ana Ruiz", "First words."),
    1700000000002: Buffer.from("Chapter 1\n\nA plain text book.\n"),
    1700000000003: await makeEpub("Ünï“côdé” 书", "Åsa Öberg", "Second words."),
    1700000000010: Buffer.from("Gone to the trash.\n"),
  };
  const [k1, k2, k3, k4] = Object.keys(files);
  const books = [
    book(k1, "Garden, Paths", "Ana Ruiz", "EPUB", { cover: IMAGES.png, publisher: "Test Press", language: "en", description: "First line\nsecond 'line'", page: 12, isbn: "9780000000002", layout: "reflowable" }),
    book(k2, "chapter 10: notes?", "", "TXT", { charset: "UTF-8", path: "C:\\Books\\old name.txt" }),
    book(k3, "Ünï“côdé” 书", "Åsa Öberg", "EPUB", { cover: IMAGES.jpeg, subject: "Tests", rights: "None", published: "2020-01-02", modified: "2021-03-04", identifier: "urn:x" }),
    book(k4, "Chapter 9", "bob", "TXT", { cover: IMAGES.gif }),
    // Listed, but its file is gone; the format can no longer be opened either.
    book("1700000000020", "Lost comic", "Zed", "CBR"),
  ].map((b) => ({ ...b, md5: files[b.key] ? md5(files[b.key]) : "0".repeat(32), size: files[b.key]?.length || 77 }));
  const notes = [
    note("1710000000001", k1, { notes: "A note, with a comma", tag: ["plants", "to do"], color: "underline-#ff0000", type: "markdown" }),
    note("1710000000002", k1, { text: "Line one\nline two", chapter: "Two & <three>", chapterIndex: 2, percentage: "0.9" }),
    note("1710000000003", k3, { notes: "Says \"yes\", twice", date: { year: 2025, month: 11, day: 23 }, tag: ["plants"] }),
    note("1710000000004", k3, { text: "Ünï 书", color: "wavy-#00ff00", chapter: "" }),
    // Colours were plain numbers in old versions.
    note("1710000000005", k2, { text: "Old colour", color: 2, notes: "kept", percentage: "0.5" }),
    note("1710000000006", k2, { text: "Old highlight", color: 5 }),
    note("1710000000007", k2, { text: "", notes: "annotation" }),
    note("1710000000008", "no-such-book", { notes: "Orphan" }),
  ];
  const bookmarks = [
    { key: "1720000000001", bookKey: k1, cfi: '{"page":"3"}', label: "Third page", percentage: "0.3", chapter: "One" },
    { key: "1720000000002", bookKey: k3, cfi: "{}", label: "书", percentage: "0", chapter: "" },
  ];
  const words = [
    { key: "1730000000001", bookKey: k1, date: { year: 2025, month: 1, day: 2 }, word: "burrow", chapter: "One", sentence: "Down the burrow, fast." },
    { key: "1730000000002", bookKey: "gone", date: { year: 2025, month: 12, day: 31 }, word: "über", chapter: "", sentence: "" },
  ];
  const plugins = [
    { key: "old-dict", type: "dictionary", displayName: "Old", icon: "dict", version: "1.0", config: { a: 1 }, autoValue: "auto", langList: { en: "English" }, voiceList: [{ name: "v" }], scriptSHA256: "ab", script: "1+1" },
    { key: "old-bare", type: "voice", displayName: "Bare", icon: "", version: "2", config: {}, scriptSHA256: "", script: "" },
  ];
  // localStorage values: strings, as the app stores them.
  const config = {
    readerConfig: JSON.stringify({ fontSize: "18", lang: "en", readerMode: "double" }),
    recentBooks: JSON.stringify([k3, k1, k2]),
    favoriteBooks: JSON.stringify([k1]),
    deletedBooks: JSON.stringify([k4]),
    shelfList: JSON.stringify({ New: null, "To read": [k1, k3], Empty: [] }),
    sortedShelfList: JSON.stringify(["To read", "Empty"]),
    noteTags: JSON.stringify(["plants", "to do"]),
    readingTime: JSON.stringify({ [k1]: 120 }),
    recordLocation: JSON.stringify({ [k1]: { percentage: "0.4", text: "First" } }),
    allowScriptBooks: JSON.stringify([k1]),
  };
  return {
    books, notes, bookmarks, words, plugins, config,
    files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.toString("base64")])),
    // A real font file isn't needed: the storage code never looks inside.
    font: Buffer.from("not really a font").toString("base64"),
    images: IMAGES,
  };
};
