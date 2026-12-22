/**
 * The reader's own-colours theme. The page's background and text colours use
 * the same stored settings as the built-in themes; this keeps the colours
 * picked, so they return when "Custom" is chosen again.
 */

export interface CustomTheme {
  /** Colours as #rrggbb. */
  background: string;
  text: string;
  /** "" follows the text colour. */
  heading: string;
  link: string;
}

export const CUSTOM_THEME_KEY = "openReaderCustomTheme";
/** The id of the theme in use: "custom" or a built-in theme's. */
export const THEME_ID_KEY = "openReaderTheme";

const HEX = /^#[0-9a-f]{6}$/i;

const channels = (color: string): number[] => {
  if (HEX.test(color))
    return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const parts = color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  return parts.length >= 3 ? parts.slice(0, 3) : [255, 255, 255];
};

export const toHex = (color: string) =>
  "#" +
  channels(color)
    .map((c) => Math.min(255, Math.round(c)).toString(16).padStart(2, "0"))
    .join("");

/** The form the reader's colours are stored in. */
export const toRgba = (color: string) => `rgba(${channels(color).join(",")},1)`;

export const readCustomTheme = (
  get: (key: string) => any
): CustomTheme | null => {
  try {
    const saved = JSON.parse(get(CUSTOM_THEME_KEY) || "null");
    if (!saved || !HEX.test(saved.background) || !HEX.test(saved.text))
      return null;
    return {
      background: saved.background,
      text: saved.text,
      heading: HEX.test(saved.heading) ? saved.heading : "",
      link: HEX.test(saved.link) ? saved.link : "",
    };
  } catch {
    return null;
  }
};

/** WCAG contrast between two colours, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [x, y] = [a, b].map((color) => {
    const [r, g, bl] = channels(color).map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  });
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Page CSS for the custom theme: its colours win over the book's own. */
export const customThemeCSS = (theme: CustomTheme) => `
body { color: ${theme.text} !important; }
body, body * { background-color: transparent !important; }
body * { color: inherit !important; }
h1, h2, h3, h4, h5, h6 { color: ${theme.heading || theme.text} !important; }
a:any-link { color: ${theme.link || theme.text} !important; }
`;
