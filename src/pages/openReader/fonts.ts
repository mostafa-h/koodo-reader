/**
 * Fonts for the new reader's pages: the bundled Lora, fonts added in
 * Settings → Font management (the same list the old reader uses), and the
 * computer's own fonts when the browser already allows listing them.
 */
import { isElectron } from "react-device-detect";
import FontUtil from "../../utils/file/fontUtil";
import { loadFontData } from "../../utils/common";
import { isFontListAllowed } from "../../utils/desktop/permissions";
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

/** Fonts the user added, and the computer's fonts if already allowed. */
export const fontChoices = async (): Promise<{
  custom: FontOption[];
  system: FontOption[];
}> => {
  const custom = FontUtil.getInstalledFonts()
    .filter((f) => f.value !== BUNDLED_READING_FONT)
    .map((f) => ({ value: f.value, label: f.label }));
  let system: FontOption[] = [];
  try {
    // Never ask for permission while reading; Settings → Font management
    // is where the list is allowed.
    const state =
      isElectron || (isTauri() && isFontListAllowed())
        ? "granted"
        : (
            await navigator.permissions?.query({
              name: "local-fonts" as PermissionName,
            })
          )?.state;
    if (state === "granted") system = (await loadFontData()) ?? [];
  } catch {
    // Browsers without the Local Font Access API.
  }
  return { custom, system };
};
