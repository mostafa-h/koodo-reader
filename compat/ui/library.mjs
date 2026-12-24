/** A made-up library, large enough to scroll, for the library's tests. */
import { createHash } from "node:crypto";
import { deflateSync, crc32 } from "node:zlib";

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
/** A picture of the given size: one colour with a lighter band. */
const picture = (w, h, [r, g, b]) => {
  const head = Buffer.alloc(13), rows = Buffer.alloc((w * 3 + 1) * h);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const light = y > h * 0.2 && y < h * 0.35 ? 70 : 0;
    rows.set([r + light, g + light, b + light].map((v) => Math.min(255, v)), y * (w * 3 + 1) + 1 + x * 3);
  }
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
  return `data:image/png;base64,${png.toString("base64")}`;
};

const FIRST = ["Amber", "Quiet", "Salt", "Northern", "Paper", "Hollow", "Silver", "Late"];
const SECOND = ["Garden", "River", "Letters", "Harbour", "Winter", "Orchard", "Clock", "Station"];
export const key = (n) => String(1700000000000 + n * 1000);

const TALL = picture(200, 320, [92, 74, 58]), WIDE = picture(240, 240, [58, 82, 92]), NORMAL = picture(210, 300, [70, 92, 60]);
const covers = [NORMAL, TALL, "", WIDE];

/** 64 books: 1 to 64. Every fourth has no cover. */
const books = FIRST.flatMap((a, i) => SECOND.map((b, j) => ({ n: i * 8 + j + 1, name: `${a} ${b}` }))).map(({ n, name }) => {
  const text = Buffer.from(`Chapter 1\n\n${name}, page one.\n`);
  return {
    key: key(n), name, author: n % 7 === 0 ? "" : `Writer ${String.fromCharCode(65 + (n % 5))}`,
    description: n % 3 === 0 ? `<p>About <b>${name}</b>.</p><p>${"A few more words. ".repeat(12)}</p>` : "",
    md5: createHash("md5").update(text).digest("hex"), cover: covers[n % 4], format: "TXT", publisher: n % 6 === 0 ? "Test Press" : "",
    size: 1000 + ((n * 37) % 64), page: 0, path: `${name.toLowerCase().replace(" ", "-")}-file.txt`, charset: "UTF-8",
    published: "", modified: "", identifier: "", language: "", subject: "", rights: "", isbn: "", layout: "",
  };
});
books[4].name = "Amber Winter, or how a very long title behaves when it takes more than two lines on a small card";
export const names = books.map((b) => b.name);
export const SERIES = "1690000000001", EMPTY_SERIES = "1690000000002";
export const byKey = { ...Object.fromEntries(books.map((b) => [b.key, b.name])), [SERIES]: "Harbour series", [EMPTY_SERIES]: "Nothing yet" };

const note = (n, book, extra) => ({
  key: String(1710000000000 + n * 86400000), bookKey: key(book), date: { year: 2025, month: 3, day: 7 }, chapter: `Chapter ${n}`, chapterIndex: 0,
  text: `Marked text ${n}`, cfi: JSON.stringify({ text: `Marked text ${n}`, percentage: "0.25", chapterTitle: `Chapter ${n}` }), range: '{"start":1,"end":5}',
  notes: "", percentage: String((n % 10) / 10), color: "background-#FEF3CD", tag: [], type: "text", ...extra,
});
const notes = [
  note(1, 1, { notes: "A plain note\nwith two lines", tag: ["plants"] }),
  note(2, 1, { notes: "# Heading\n\nSome **bold** words\n\n- one\n- two", type: "markdown", tag: ["plants", "to do"] }),
  note(3, 2, { notes: '<p>Page <i>markup</i><img src="x" onerror="window.broken=1"></p>', type: "html" }),
  note(4, 12, { notes: "A note in a book of the series", tag: ["to do"] }),
  note(5, 60, { notes: "In the trash" }),
  note(6, 1, { notes: "annotation", text: "" }),
  ...Array.from({ length: 45 }, (_, i) => note(10 + i, (i % 3) + 1, i % 9 === 0 ? { tag: ["plants"] } : {})),
];

const read = (n, percentage) => [key(n), { percentage, chapterTitle: "Chapter 1", text: "" }];
export const makeLibrary = (images) => ({
  books, notes, bookmarks: [], plugins: [],
  words: [{ key: "1730000000001", bookKey: key(1), date: { year: 2025, month: 1, day: 2 }, word: "burrow", chapter: "One", sentence: "" }],
  files: Object.fromEntries(books.map((b) => [b.key, Buffer.from(`Chapter 1\n\n${b.name}, page one.\n`).toString("base64")])),
  font: "", images,
  config: {
    readerConfig: JSON.stringify({ lang: "en", bookSortCode: '{"sort":2,"order":1}', isUpgradedConfig: "yes" }),
    recentBooks: JSON.stringify([key(9), key(2), SERIES]),
    favoriteBooks: JSON.stringify([key(3), key(20), key(1)]),
    topBooks: JSON.stringify([key(30)]),
    deletedBooks: JSON.stringify([key(60), key(61)]),
    // 12 and 13 belong to the series; 62 is on a shelf and in no other list.
    bookCollection: JSON.stringify({ [SERIES]: { key: SERIES, name: byKey[SERIES], books: [key(12), key(13), key(14), key(15), key(16)] }, [EMPTY_SERIES]: { key: EMPTY_SERIES, name: byKey[EMPTY_SERIES], books: [] } }),
    shelfList: JSON.stringify({ New: null, "To read": [key(1), key(62), key(12), key(60)], Bare: [] }),
    sortedShelfList: JSON.stringify(["To read", "Bare"]),
    noteTags: JSON.stringify(["plants", "to do", "unused"]),
    recordLocation: JSON.stringify(Object.fromEntries([read(1, "0.4"), read(2, "1"), read(3, "0"), read(9, "0.05"), read(12, "1"), read(13, "0.5")])),
    readingTime: JSON.stringify({ [key(1)]: 120, [key(9)]: 60 }),
  },
});
