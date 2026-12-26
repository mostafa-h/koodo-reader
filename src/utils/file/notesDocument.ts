/** Notes or highlights as a document to read: Markdown, plain text or HTML. */
import { APP_NAME } from "../../constants/brand";
import i18n from "../../i18n";
import { ReadingTimeUtil } from "../core";
import { escapeHtml } from "../ui/sanitize";

/** One exported note; see noteRow() in export.ts. */
export interface NoteRow {
  bookName: string;
  bookAuthor: string;
  chapter?: string;
  text?: string;
  notes?: string;
  date: string;
  color: string;
  tag: string;
}

/** The rows of each book, in the order in which the books come up. */
export const groupByBook = <T extends { bookName: string }>(rows: T[]) => {
  const books = new Map<string, T[]>();
  for (const row of rows)
    books.set(row.bookName, [...(books.get(row.bookName) || []), row]);
  return books;
};

const titleOf = (heading: string) => `${APP_NAME} - ${i18n.t(heading)}`;
const authorOf = (row: NoteRow) => row.bookAuthor || i18n.t("Unknown author");

/** Date, colour and tags, those that there are. */
const detailsOf = (row: NoteRow): string[] =>
  (
    [
      ["Date", row.date],
      ["Color", row.color],
      ["Tags", row.tag],
    ] as const
  )
    .filter(([, value]) => value)
    .map(([label, value]) => `${i18n.t(label)}: ${value}`);

const toMarkdown = (heading: string, rows: NoteRow[]) => {
  const parts = [`# ${titleOf(heading)}`];
  for (const [name, entries] of groupByBook(rows)) {
    parts.push(`## ${name}`, `*${authorOf(entries[0])}*`);
    for (const row of entries) {
      if (row.chapter) parts.push(`### ${row.chapter}`);
      if (row.text) parts.push(`> ${row.text.replace(/\r?\n/g, "\n> ")}`);
      if (row.notes) parts.push(`**${i18n.t("Note")}:** ${row.notes}`);
      const details = detailsOf(row);
      if (details.length) parts.push(`*${details.join(" | ")}*`);
      parts.push("---");
    }
  }
  return parts.map((part) => part + "\n\n").join("");
};

const toText = (heading: string, rows: NoteRow[]) => {
  let text = `${titleOf(heading)}\n${"=".repeat(40)}\n\n`;
  for (const [name, entries] of groupByBook(rows)) {
    text +=
      `${i18n.t("Book")}: ${name}\n` +
      `${i18n.t("Author")}: ${authorOf(entries[0])}\n${"-".repeat(40)}\n\n`;
    for (const row of entries) {
      const lines = [
        row.chapter && `${i18n.t("Chapter")}: ${row.chapter}`,
        row.text && `${i18n.t("Text")}: ${row.text}`,
        row.notes && `${i18n.t("Note")}: ${row.notes}`,
        ...detailsOf(row),
      ].filter(Boolean);
      text += lines.join("\n") + "\n\n";
    }
    text += "\n";
  }
  return text;
};

const STYLE = `
  body { margin: 0; background: #fff; color: #2b2722; font: 15px/1.6 Georgia, "Times New Roman", "Noto Serif", serif; }
  main { max-width: 718px; margin: 0 auto; padding: 32px 24px; }
  h1, h2, h3, p { margin: 0; overflow-wrap: anywhere; }
  h1 { padding-bottom: 12px; border-bottom: 2px solid #5c6b3c; font-size: 26px; line-height: 1.3; }
  h2 { margin-top: 32px; font-size: 20px; line-height: 1.35; }
  .author { color: #6f675c; font-style: italic; }
  article { margin-top: 16px; padding: 16px 18px; border: 1px solid #e2dacb; border-radius: 8px; }
  h3 { margin-bottom: 8px; font-size: 15px; color: #5c6b3c; }
  blockquote { margin: 0; padding: 2px 0 2px 14px; border-left: 4px solid #d8cfbd; }
  blockquote, .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  .note { margin-top: 10px; }
  .details { margin-top: 10px; font-size: 13px; color: #6f675c; }
  @media print { main { padding: 0; } article { break-inside: avoid; } }
`;

const entryHtml = (row: NoteRow) => {
  // Only a real colour may get into the style.
  const isColor = /^#[\da-f]{3,8}$/i.test(row.color);
  const line = isColor ? ` style="border-left-color: ${row.color}"` : "";
  const details = detailsOf(row).join(" | ");
  return [
    "<article>",
    row.chapter && `<h3>${escapeHtml(row.chapter)}</h3>`,
    row.text && `<blockquote${line}>${escapeHtml(row.text)}</blockquote>`,
    row.notes &&
      `<p class="note"><strong>${escapeHtml(i18n.t("Note"))}:</strong> ${escapeHtml(row.notes)}</p>`,
    details && `<p class="details">${escapeHtml(details)}</p>`,
    "</article>",
  ]
    .filter(Boolean)
    .join("\n");
};

export const toHtml = (heading: string, rows: NoteRow[]) => {
  const title = escapeHtml(titleOf(heading));
  const books = [...groupByBook(rows)].map(([name, entries]) =>
    [
      "<section>",
      `<h2>${escapeHtml(name)}</h2>`,
      `<p class="author">${escapeHtml(authorOf(entries[0]))}</p>`,
      ...entries.map(entryHtml),
      "</section>",
    ].join("\n")
  );
  return `<!doctype html>
<html lang="${escapeHtml(ReadingTimeUtil.getDateLocale(i18n.language))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>${title}</h1>
${books.join("\n")}
</main>
</body>
</html>
`;
};

export const DOCUMENTS = { md: toMarkdown, txt: toText, html: toHtml };
