/**
 * The ways to mark text in a book. A mark is stored in the note's colour as
 * "style-#color". Highlights and lines are drawn over the page; bold and
 * colored text are painted with the CSS Custom Highlight API, which leaves
 * the page itself alone, so nothing moves and saved positions stay right.
 */
import { AppConfig } from "../../utils/core";
import type { IconName } from "../../components/ui";

export type MarkStyle =
  | "background"
  | "bold"
  | "underline"
  | "wavy"
  | "strikethrough"
  | "color";

type Swatch = [color: string, name: string];

const NAMES = ["Pink", "Yellow", "Green", "Blue"];
const BACKGROUNDS: Swatch[] = [
  ...AppConfig.HighlightPresetColors.background.map(
    (color: string, i: number): Swatch => [color, NAMES[i]]
  ),
  ["#FFD9B3", "Orange"],
  ["#E9D5FF", "Purple"],
];
const LINE_NAMES = ["Red", "Blue", "Orange", "Green"];
const LINES: Swatch[] = [
  ...AppConfig.HighlightPresetColors.underline.map(
    (color: string, i: number): Swatch => [color, LINE_NAMES[i]]
  ),
  ["#A855F7", "Purple"],
  ["#8A8175", "Gray"],
];
// Readable on light and on dark pages.
const TEXT_COLORS: Swatch[] = [
  ["#D6453D", "Red"],
  ["#3B82F6", "Blue"],
  ["#D97706", "Orange"],
  ["#2F9E5B", "Green"],
  ["#9061F9", "Purple"],
  ["#8A8175", "Gray"],
];

export const MARKS: Record<
  MarkStyle,
  { label: string; icon: IconName; colors: Swatch[] }
> = {
  background: { label: "Highlight", icon: "highlighter", colors: BACKGROUNDS },
  // The color only marks it in the list of highlights.
  bold: { label: "Bold", icon: "bold", colors: [["#8A8175", "Gray"]] },
  underline: { label: "Underline", icon: "underline", colors: LINES },
  wavy: { label: "Wavy underline", icon: "underline-wavy", colors: LINES },
  strikethrough: {
    label: "Strikethrough",
    icon: "strikethrough",
    colors: LINES,
  },
  color: { label: "Text color", icon: "text-color", colors: TEXT_COLORS },
};

export const MARK_STYLES = Object.keys(MARKS) as MarkStyle[];

/** Bold and color change the letters; the others are drawn over the page. */
export const isTextStyle = (style: string) =>
  style === "bold" || style === "color";

/** PDF pages are pictures, so their letters can't be changed. */
export const marksFor = (isPdf: boolean) => {
  const canChangeLetters =
    !isPdf && typeof CSS !== "undefined" && "highlights" in CSS;
  return MARK_STYLES.filter((style) => canChangeLetters || !isTextStyle(style));
};

/** Marks of one family replace each other: a text has one underline. */
export const markFamily = (style: string) =>
  style === "wavy" ? "underline" : style;

const markName = (isBold: boolean, color?: string) =>
  `ebuck-${isBold ? "bold" : "text"}${color ? "-" + color.slice(1).toLowerCase() : ""}`;

const boldShadow = (color: string) =>
  `text-shadow: .025em 0 ${color}, -.025em 0 ${color};`;

/** CSS for each page of a book. */
export const textMarkCSS = [
  `::highlight(${markName(true)}) { ${boldShadow("currentColor")} }`,
  ...TEXT_COLORS.flatMap(([color]) => [
    `::highlight(${markName(false, color)}) { color: ${color}; }`,
    `::highlight(${markName(true, color)}) { color: ${color}; ${boldShadow(color)} }`,
  ]),
].join("\n");

/** Paints bold and colored text in the pages now loaded. */
export class TextMarks {
  private ranges = new Map<
    string,
    { registry: any; name: string; range: Range }
  >();

  remove(key: string) {
    const mark = this.ranges.get(key);
    if (!mark) return;
    mark.registry.get(mark.name)?.delete(mark.range);
    this.ranges.delete(key);
  }

  set(
    key: string,
    doc: Document,
    range: Range,
    marks: { styleType: string; color: string }[]
  ) {
    this.remove(key);
    const isBold = marks.some((mark) => mark.styleType === "bold");
    const color = marks.find((mark) => mark.styleType === "color")?.color;
    if (!isBold && !color) return;
    const win = doc.defaultView as any;
    const registry = win?.CSS?.highlights;
    if (!registry) return;
    const name = markName(isBold, color);
    if (!registry.has(name)) registry.set(name, new win.Highlight());
    registry.get(name).add(range);
    this.ranges.set(key, { registry, name, range });
  }
}
