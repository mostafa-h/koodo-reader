/**
 * Reader settings for the open reader. They use the same stored keys as the
 * old reader, so font, size and theme carry over between the two.
 */

import {
  customThemeCSS,
  readCustomThemes,
  THEME_ID_KEY,
  toRgba,
  type CustomTheme,
} from "./customTheme";

export interface ReaderSettings {
  fontSize: number;
  lineHeight: number;
  /** "" keeps the book's own font. */
  fontFamily: string;
  textAlign: string;
  paraSpacing: number;
  letterSpacing: number;
  /** Extra side margin in pixels; the old reader's range is -40 to 80. */
  margin: number;
  backgroundColor: string;
  textColor: string;
  /** The custom theme while it is in use. */
  customTheme: CustomTheme | null;
  /** "single", "double" or "scroll". */
  readerMode: string;
  /** Text-free page turns for PDFs and comics. */
  pdfReaderMode: string;
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  fontSize: 18,
  lineHeight: 1.5,
  fontFamily: "",
  textAlign: "",
  paraSpacing: 0,
  letterSpacing: 0,
  margin: 0,
  backgroundColor: "rgba(251,248,242,1)",
  textColor: "rgba(43,39,34,1)",
  customTheme: null,
  readerMode: "single",
  pdfReaderMode: "single",
};

const num = (value: unknown, fallback: number) => {
  const parsed = parseFloat(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Reads the settings; `get` is ConfigService.getReaderConfig. */
export const loadSettings = (get: (key: string) => any): ReaderSettings => {
  const family = String(get("fontFamily") || "");
  const custom =
    readCustomThemes(get).find((theme) => theme.id === get(THEME_ID_KEY)) ??
    null;
  // Other settings can change the page colours too; then it's not in use.
  const isCustomInUse =
    !!custom &&
    get("backgroundColor") === toRgba(custom.background) &&
    get("textColor") === toRgba(custom.text);
  return {
    fontSize: num(get("fontSize"), DEFAULT_SETTINGS.fontSize),
    lineHeight: num(get("lineHeight"), DEFAULT_SETTINGS.lineHeight),
    fontFamily: family === "Built-in font" ? "" : family,
    textAlign: String(get("textAlign") || ""),
    paraSpacing: num(get("paraSpacing"), 0),
    letterSpacing: num(get("letterSpacing"), 0),
    margin: num(get("margin"), 0),
    backgroundColor: String(
      get("backgroundColor") || DEFAULT_SETTINGS.backgroundColor
    ),
    textColor: String(get("textColor") || DEFAULT_SETTINGS.textColor),
    customTheme: isCustomInUse ? custom : null,
    readerMode: ["single", "double", "scroll"].includes(get("readerMode"))
      ? get("readerMode")
      : "single",
    pdfReaderMode: ["single", "double", "scroll"].includes(get("pdfReaderMode"))
      ? get("pdfReaderMode")
      : "single",
  };
};

/** Stored values for a changed setting, in the old reader's format. */
export const storedValue = (key: keyof ReaderSettings, value: unknown) =>
  key === "fontFamily" && !value ? "Built-in font" : String(value);

/**
 * A font name as a CSS font-family value. The computer's fonts come as a
 * ready list ("Full Name", "PostScript", "Family").
 */
export const cssFamily = (family: string) => {
  if (/^[\w-]+$/.test(family)) return family;
  if (/^"[^"]*"(\s*,\s*"[^"]*")*$/.test(family.trim()))
    return family.trim().replace(/[;{}<>\\]/g, "");
  return `"${family.replace(/["\\;{}<>]/g, "")}"`;
};

/** CSS put into each page of a reflowable book. */
export const bookCSS = (s: ReaderSettings) => `
@namespace epub "http://www.idpf.org/2007/ops";
html {
  /* The page takes its colours from the reading theme. With "light dark" a
     device in dark mode paints it black, whatever the theme. */
  color-scheme: only light;
  color: ${s.textColor};
  background: transparent;
  font-size: ${s.fontSize}px;
  ${s.letterSpacing ? `letter-spacing: ${s.letterSpacing}px;` : ""}
}
body {
  ${s.fontFamily ? `font-family: ${cssFamily(s.fontFamily)} !important;` : ""}
}
${s.fontFamily ? `body * { font-family: inherit !important; }` : ""}
p, li, blockquote, dd {
  line-height: ${s.lineHeight};
  ${s.textAlign ? `text-align: ${s.textAlign} !important;` : ""}
  ${s.paraSpacing ? `margin-block-end: ${s.paraSpacing}px;` : ""}
}
a:any-link { color: inherit; }
pre { white-space: pre-wrap !important; }
aside[epub|type~="footnote"] { display: none; }
${s.customTheme ? customThemeCSS(s.customTheme) : ""}
`;

export interface LayoutAttributes {
  flow: "paginated" | "scrolled";
  maxColumnCount: number;
  margin: number;
  gap: string;
  maxInlineSize: number;
}

/** Attributes for foliate's paginator (reflowable books). */
export const layoutAttributes = (s: ReaderSettings): LayoutAttributes => ({
  flow: s.readerMode === "scroll" ? "scrolled" : "paginated",
  maxColumnCount: s.readerMode === "double" ? 2 : 1,
  // Small: the reader's own top and bottom rows hold the title and progress.
  margin: 24,
  gap: `${Math.max(2, Math.min(15, 6 + s.margin / 8))}%`,
  // Per column: two 720px columns fit side by side on wide windows.
  maxInlineSize: 720,
});

/** Whether a fixed-layout book (PDF, comic) shows two pages side by side. */
export const isSpread = (s: ReaderSettings) => s.pdfReaderMode === "double";
