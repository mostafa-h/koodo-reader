/**
 * Permissions in the installed (Tauri) app. The webview's own prompts name
 * "http://tauri.localhost", so the native side answers them silently
 * (src-tauri/src/window.rs) and the app asks here first, in its own name.
 */
import i18n from "../../i18n";
import { APP_NAME } from "../../constants/brand";
import { ConfigService } from "../core";
import { vexComfirmAsync } from "../ui/dialogs";
import { isTauri } from "../opds/httpFetch";

const FONTS_ALLOWED = "isFontListAllowed";
let refusedFonts = false;

/** Whether the user already let the app list the computer's fonts. */
export const isFontListAllowed = () =>
  ConfigService.getReaderConfig(FONTS_ALLOWED) === "yes";

/**
 * Asks once to list the computer's fonts. A "no" lasts until the app is
 * started again. Browsers show their own prompt instead.
 */
export const askFontList = async (): Promise<boolean> => {
  if (!isTauri() || isFontListAllowed()) return true;
  if (refusedFonts) return false;
  const allowed = await vexComfirmAsync(
    i18n.t(
      "{{app}} needs to see the fonts installed on this computer, so you can choose them for the app and your books.",
      { app: APP_NAME }
    ),
    "Allow",
    "Not now"
  );
  if (allowed) ConfigService.setReaderConfig(FONTS_ALLOWED, "yes");
  else refusedFonts = true;
  return !!allowed;
};
