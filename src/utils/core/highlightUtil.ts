import type { ConfigService as ConfigServiceType } from "./configService";

/**
 * Highlight colours and styles. Open replacement for Koodo's closed
 * `HighlightUtil`. Highlights are stored either as a number (an index into
 * the legacy presets) or as "styleType-#color", e.g. "background-#FEF3CD".
 */
export interface HighlightValue {
  styleType: string;
  color: string;
}

const LEGACY_PRESETS = [
  "color-0", "color-1", "color-2", "color-3",
  "line-0", "line-1", "line-2", "line-3",
];
const LEGACY_BACKGROUNDS = ["#FEF3CD", "#FBFACC", "#CEFACD", "#CDE9FA"];
const LEGACY_LINES = ["#FF0000", "#000080", "#0000FF", "#2EFF2E"];

const DEFAULT_NOTE = "background-#FEF3CD";
const DEFAULT_MARK = "background-#F3C9C9";
const DEFAULT_NOTE_VALUE: HighlightValue = { styleType: "background", color: "#FEF3CD" };
const DEFAULT_MARK_VALUE: HighlightValue = { styleType: "background", color: "#F3C9C9" };

const TTS_KEY = "ttsHighlight";
const SEARCH_KEY = "searchHighlight";
const NOTE_KEY = "noteHighlight";

const fromString = (value: string): HighlightValue => {
  const [styleType, color] = value.split("-");
  return { styleType, color };
};

const fromLegacyIndex = (index: number): HighlightValue | null => {
  if (!(index >= 0 && index < LEGACY_PRESETS.length)) return null;
  const isBackground = LEGACY_PRESETS[index].includes("color");
  const slot = parseInt(LEGACY_PRESETS[index].split("-")[1], 10);
  return {
    styleType: isBackground ? "background" : "underline",
    color: isBackground ? LEGACY_BACKGROUNDS[slot] : LEGACY_LINES[slot],
  };
};

/** "#RRGGBB" (or "#RGB") → "rgba(r, g, b, alpha)"; other values unchanged. */
const withAlpha = (color: string, alpha: number) => {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  if (full.length !== 6) return color;
  const channel = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
};

export class HighlightUtil {
  private ConfigService: typeof ConfigServiceType;

  constructor(configService: typeof ConfigServiceType) {
    this.ConfigService = configService;
  }

  getHighlightValue = (value: number | string): HighlightValue => {
    if (typeof value !== "number") return fromString(value);
    return fromLegacyIndex(value) || { ...DEFAULT_NOTE_VALUE };
  };
  convertNumberToHighlightValue = (value: number | string) => this.getHighlightValue(value);
  formatHighlightValue = (value: HighlightValue) => `${value.styleType}-${value.color}`;

  // Default style for new notes and highlights.
  getNoteHighlightString = (): string =>
    this.ConfigService.getReaderConfig(NOTE_KEY) || DEFAULT_NOTE;
  getNoteHighlightValue = (): HighlightValue => {
    const value = this.getNoteHighlightString();
    return value ? fromString(value) : DEFAULT_NOTE_VALUE;
  };
  saveNoteHighlightValue = (value: HighlightValue) => {
    this.ConfigService.setReaderConfig(NOTE_KEY, this.formatHighlightValue(value));
  };

  // Text-to-speech: the sentence being read aloud.
  getTtsHighlightString = (): string =>
    this.ConfigService.getReaderConfig(TTS_KEY) || DEFAULT_MARK;
  getTtsHighlightValue = (): HighlightValue => {
    const value = this.getTtsHighlightString();
    return value ? fromString(value) : DEFAULT_MARK_VALUE;
  };
  saveTtsHighlightValue = (value: HighlightValue) => {
    this.ConfigService.setReaderConfig(TTS_KEY, this.formatHighlightValue(value));
  };

  // Search results in the book.
  getSearchHighlightString = (): string =>
    this.ConfigService.getReaderConfig(SEARCH_KEY) || DEFAULT_MARK;
  getSearchHighlightValue = (): HighlightValue => {
    const value = this.ConfigService.getReaderConfig(SEARCH_KEY);
    return value ? fromString(value) : DEFAULT_MARK_VALUE;
  };
  saveSearchHighlightValue = (value: HighlightValue) => {
    this.ConfigService.setReaderConfig(SEARCH_KEY, this.formatHighlightValue(value));
  };

  /**
   * CSS for a highlight. `isOverlay` is for highlights drawn as boxes over
   * the text (PDF and fixed layouts); `isVertical` for vertical writing.
   */
  buildHighlightStyleForType = (
    value: number | string,
    isOverlay?: boolean,
    isVertical?: boolean
  ): string => {
    let styleType = "background";
    let color = "#FEF3CD";
    if (typeof value === "number") {
      const legacy = fromLegacyIndex(value);
      if (legacy) ({ styleType, color } = legacy);
    } else {
      ({ styleType, color } = fromString(value));
    }
    const paint = styleType === "background" ? withAlpha(color, 0.8) : color;
    const decoration = (line: string) =>
      `${line} text-decoration-color: ${paint}; text-decoration-thickness: 2px; text-decoration-skip-ink: none;`;
    const middleBand = (direction: string) =>
      `background: linear-gradient(${direction}transparent calc(50% - 1px), ${paint} calc(50% - 1px), ${paint} calc(50% + 1px), transparent calc(50% + 1px));`;

    switch (styleType) {
      case "background":
        return isOverlay
          ? `background: ${paint}; mix-blend-mode: multiply;`
          : `background: ${paint};`;
      case "underline":
        if (isOverlay) {
          return isVertical
            ? `border-right: 2px solid ${paint};`
            : `border-bottom: 2px solid ${paint};`;
        }
        return decoration("text-decoration: underline;");
      case "strikethrough":
        if (isOverlay) return middleBand("");
        if (isVertical) return middleBand("to right, ");
        return decoration("text-decoration: line-through;");
      case "wavy": {
        const stroke = color.replace("#", "%23");
        const svg = (w: number, h: number, path: string) =>
          `url("data:image/svg+xml,%3Csvg xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' width='${w}' height='${h}'%3E%3Cpath d='${path}' fill='none' stroke='${stroke}' stroke-width='1.5'%2F%3E%3C%2Fsvg%3E")`;
        if (isOverlay) {
          return `background-image: ${svg(6, 3, "M0 2 Q1.5 0 3 2 Q4.5 4 6 2")}; background-repeat: repeat-x; background-position: bottom; background-size: 6px 3px;`;
        }
        if (isVertical) {
          return `background-image: ${svg(3, 6, "M2 0 Q0 1.5 2 3 Q4 4.5 2 6")}; background-repeat: repeat-y; background-position: right; background-size: 3px 6px;`;
        }
        return decoration("text-decoration-line: underline; text-decoration-style: wavy;");
      }
      default:
        return `background: ${paint};`;
    }
  };

  /** React style for a small preview swatch of a highlight style. */
  buildHighlightPreviewStyle = (styleType: string, color: string): Record<string, string> => {
    const line = {
      textDecorationColor: color,
      textDecorationThickness: "2px",
      textDecorationSkipInk: "none",
    };
    switch (styleType) {
      case "underline":
        return { textDecoration: "underline", ...line };
      case "strikethrough":
        return { textDecoration: "line-through", ...line };
      case "wavy":
        return { textDecorationLine: "underline", textDecorationStyle: "wavy", ...line };
      case "background":
      default:
        return { background: color };
    }
  };

  buildTtsHighlightStyle = (isOverlay?: boolean, isVertical?: boolean) =>
    this.buildHighlightStyleForType(this.getTtsHighlightString(), isOverlay, isVertical);
  buildTtsHighlightPreviewStyle = (styleType: string, color: string) =>
    this.buildHighlightPreviewStyle(styleType, color);
  buildSearchHighlightStyle = (isOverlay?: boolean, isVertical?: boolean) =>
    this.buildHighlightStyleForType(this.getSearchHighlightString(), isOverlay, isVertical);
  buildSearchHighlightPreviewStyle = (styleType: string, color: string) =>
    this.buildHighlightPreviewStyle(styleType, color);
}

export default HighlightUtil;
