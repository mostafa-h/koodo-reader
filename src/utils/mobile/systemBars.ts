/**
 * Android's status bar and navigation buttons lie over the app. The native
 * side (src-tauri/android/MainActivity.kt) reports their height; styles use
 * it through --safe-top and --safe-bottom. Does nothing anywhere else, where
 * those two come from env(safe-area-inset-*).
 */
interface NativeSystemBars {
  top: () => number;
  bottom: () => number;
  setColor: (color: string, isDark: boolean) => void;
}

const nativeBars = (): NativeSystemBars | undefined =>
  typeof window === "undefined" ? undefined : (window as any).EbuckSystemBars;

const setInsets = (top: number, bottom: number) => {
  const { style } = document.documentElement;
  style.setProperty("--safe-top", `${top}px`);
  style.setProperty("--safe-bottom", `${bottom}px`);
};

export const initSystemBars = () => {
  const bars = nativeBars();
  if (!bars) return;
  (window as any).__EBUCK_SET_INSETS__ = setInsets;
  setInsets(bars.top(), bars.bottom());
};

/** "#rgb", "#rrggbb", "rgb(…)" or "rgba(…)" as red, green and blue. */
export const parseColor = (color: string): [number, number, number] | null => {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [
      number,
      number,
      number,
    ];
  }
  const parts = color.match(/^\s*rgba?\(([^)]+)\)/i)?.[1].split(/[\s,/]+/);
  const rgb = parts?.filter(Boolean).slice(0, 3).map(Number);
  return rgb?.length === 3 && rgb.every((n) => n >= 0 && n <= 255)
    ? (rgb.map(Math.round) as [number, number, number])
    : null;
};

export const isDarkColor = ([r, g, b]: [number, number, number]) =>
  (r * 299 + g * 587 + b * 114) / 1000 < 128;

/** Picks bar icons that can be read on `color`. */
export const setSystemBarColor = (color: string) => {
  const bars = nativeBars();
  const rgb = bars && parseColor(color);
  if (!bars || !rgb) return;
  const hex = "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  bars.setColor(hex, isDarkColor(rgb));
};

/** The app's own colour, light or dark. */
export const resetSystemBarColor = () =>
  setSystemBarColor(
    document.documentElement.dataset.theme === "dark" ? "#1f1c18" : "#f6f1e7"
  );
