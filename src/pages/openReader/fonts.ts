/**
 * Fonts for the new reader's pages: the bundled Lora, fonts added in
 * Settings → Font management, and the device's own fonts once allowed.
 */
import { isElectron } from "react-device-detect";
import FontUtil from "../../utils/file/fontUtil";
import {
  askFontList,
  isFontListAllowed,
} from "../../utils/desktop/permissions";
import { isTauri } from "../../utils/opds/httpFetch";
import {
  BUNDLED_READING_FONT,
  injectBundledReadingFont,
} from "../../utils/reader/readingDefaults";

export interface FontOption {
  value: string;
  label: string;
}

const urls = new Map<string, Promise<string>>();
const fontUrl = (key: string) => {
  if (!urls.has(key))
    urls.set(
      key,
      FontUtil.getFontUrl(key).catch(() => "")
    );
  return urls.get(key)!;
};

/** Makes the chosen font available inside a book page. */
export const loadFontInto = async (
  doc: Document | undefined,
  family: string
) => {
  if (!family || !doc?.head) return;
  if (family === BUNDLED_READING_FONT && !FontUtil.isCustomFont(family)) {
    injectBundledReadingFont(doc);
    return;
  }
  if (!FontUtil.isCustomFont(family)) return;
  const id = `ebuck-font-${family.replace(/[^\w-]/g, "_")}`;
  if (doc.getElementById(id)) return;
  const url = await fontUrl(family);
  if (!url || !doc.head || doc.getElementById(id)) return;
  const style = doc.createElement("style");
  style.id = id;
  style.textContent = `@font-face { font-family: "${family.replace(/"/g, "")}"; src: url("${url}"); font-display: swap; }`;
  doc.head.append(style);
};

/** Fonts the user added. */
export const customFonts = (): FontOption[] =>
  FontUtil.getInstalledFonts()
    .filter((f) => f.value !== BUNDLED_READING_FONT)
    .map((f) => ({ value: f.value, label: f.label }));

/** The Local Font Access API, where the browser has it. */
const queryFonts = () =>
  (window as { queryLocalFonts?: () => Promise<{ family: string }[]> })
    .queryLocalFonts;

/** "ask": the list needs a yes first. "none": it can't be had here. */
export type FontAccess = "granted" | "ask" | "denied" | "none";

export const systemFontAccess = async (): Promise<FontAccess> => {
  if (!queryFonts()) return "none";
  if (isElectron) return "granted";
  if (isTauri()) return isFontListAllowed() ? "granted" : "ask";
  try {
    const { state } = await navigator.permissions.query({
      name: "local-fonts" as PermissionName,
    });
    return state === "prompt" ? "ask" : state;
  } catch {
    return "ask";
  }
};

/** The device's font families, once each. */
export const systemFonts = async (): Promise<FontOption[]> => {
  try {
    const fonts = (await queryFonts()?.call(window)) ?? [];
    const families = [...new Set(fonts.map((f) => f.family))];
    return families
      .filter((family) => family && !family.startsWith("."))
      .sort((a, b) => a.localeCompare(b))
      .map((family) => ({
        value: `"${family.replace(/"/g, "")}"`,
        label: family,
      }));
  } catch (err) {
    console.error("Could not list the fonts", err);
    return [];
  }
};

/** Asks for the list (call it from a click) and returns it. */
export const allowSystemFonts = async () =>
  (await askFontList()) ? systemFonts() : [];
