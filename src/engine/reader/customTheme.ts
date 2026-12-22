/**
 * The reader's own-colours themes, saved by name. The page's background and
 * text colours use the same stored settings as the built-in themes.
 */

export interface CustomTheme {
  id: string;
  name: string;
  /** Colours as #rrggbb. */
  background: string;
  text: string;
  /** "" follows the text colour. */
  heading: string;
  link: string;
}

export const CUSTOM_THEMES_KEY = "openReaderCustomTheme";
/** The id of the theme in use: a custom or a built-in one. */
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

/** The saved themes; anything damaged is left out. */
export const readCustomThemes = (get: (key: string) => any): CustomTheme[] => {
  try {
    const saved = JSON.parse(get(CUSTOM_THEMES_KEY) || "[]");
    // The first version kept a single theme, without an id or a name.
    const list: any[] = Array.isArray(saved) ? saved : [saved];
    return list
      .filter((s) => s && HEX.test(s.background) && HEX.test(s.text))
      .map((s) => ({
        id: String(s.id || "custom"),
        name: String(s.name || ""),
        background: s.background,
        text: s.text,
        heading: HEX.test(s.heading) ? s.heading : "",
        link: HEX.test(s.link) ? s.link : "",
      }));
  } catch {
    return [];
  }
};

/** The first of "My theme 1", "My theme 2"… that isn't taken. */
export const newThemeName = (base: string, themes: CustomTheme[]) => {
  let n = 1;
  while (themes.some((theme) => theme.name === `${base} ${n}`)) n++;
  return `${base} ${n}`;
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
