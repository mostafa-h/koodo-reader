/** The theme colour the user chose, as the app's accent. */
import { ConfigService } from "../core";
import { parseColor } from "../mobile/systemBars";

type Rgb = [number, number, number];

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
/** WCAG AA for text. */
const READABLE = 4.5;

const luminance = (color: Rgb): number => {
  const [r, g, b] = color.map((part) => {
    const value = part / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (one: Rgb, other: Rgb): number => {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

const mix = (color: Rgb, other: Rgb, share: number): Rgb =>
  color.map((part, i) => Math.round(part + (other[i] - part) * share)) as Rgb;

/** Darker or lighter, as little as needed to be read on all backgrounds. */
export const makeReadable = (
  color: Rgb,
  backgrounds: Rgb[],
  isDark: boolean
): Rgb => {
  const end = isDark ? WHITE : BLACK;
  for (let step = 0; step < 255; step++) {
    const tried = mix(color, end, step / 255);
    if (backgrounds.every((under) => contrast(tried, under) >= READABLE))
      return tried;
  }
  return end;
};

const toCss = (color: Rgb) => `rgb(${color.join(", ")})`;

/** The tokens that follow the theme colour. */
export const accentTokens = (
  color: Rgb,
  { appBg, surface, isDark }: { appBg: Rgb; surface: Rgb; isDark: boolean }
): Record<string, string> => {
  const accent = makeReadable(color, [appBg, surface], isDark);
  return {
    "--accent": toCss(accent),
    "--accent-hover": toCss(mix(accent, isDark ? WHITE : BLACK, 0.15)),
    // For lines and dots, which need less contrast.
    "--accent-light": toCss(isDark ? accent : mix(accent, WHITE, 0.12)),
    "--accent-soft": `rgba(${accent.join(", ")}, ${isDark ? 0.14 : 0.12})`,
    // The lightest or darkest of the two backgrounds, as in tokens.css.
    "--on-accent": toCss(isDark ? appBg : surface),
  };
};

/** Once the styles are there and the app knows whether it is dark. */
export const applyThemeColor = () => {
  const color = parseColor(ConfigService.getReaderConfig("themeColor") || "");
  if (!color) return;
  const root = document.documentElement;
  const read = (name: string) =>
    parseColor(getComputedStyle(root).getPropertyValue(name));
  const appBg = read("--app-bg");
  const surface = read("--surface-1");
  if (!appBg || !surface) return;
  const isDark = root.dataset.theme === "dark";
  for (const [name, value] of Object.entries(
    accentTokens(color, { appBg, surface, isDark })
  ))
    root.style.setProperty(name, value);
};
