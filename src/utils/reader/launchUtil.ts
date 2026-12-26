/** What the user changed about the app's look: font, CSS and picture. */
import { ConfigService } from "../core";
import BackgroundUtil from "../file/backgroundUtil";
import FontUtil from "../file/fontUtil";

const FONT_STYLE = "custom-system-font-style";
const OWN_STYLE = "custom-system-style";

/** Puts the CSS in the page, after all others; no CSS, no element. */
const setStyle = (id: string, css: string) => {
  document.getElementById(id)?.remove();
  if (!css) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = css;
  document.head.append(style);
};

let fontUrl = "";
let fontTurn = 0;

export const applyCustomSystemFont = async (): Promise<void> => {
  const turn = ++fontTurn;
  const font: string = ConfigService.getReaderConfig("systemFont") || "";
  const isOwn = FontUtil.isCustomFont(font);
  const url = isOwn ? await FontUtil.getFontUrl(font) : "";
  if (turn !== fontTurn) {
    // Another one was chosen in the meantime.
    if (url) URL.revokeObjectURL(url);
    return;
  }
  if (fontUrl) URL.revokeObjectURL(fontUrl);
  fontUrl = url;

  const family = isOwn ? JSON.stringify(font) : font;
  setStyle(
    FONT_STYLE,
    url && `@font-face { font-family: ${family}; src: url("${url}"); }`
  );
  const { style } = document.body;
  const root = document.documentElement;
  // Many parts of the app name this font themselves.
  root.style.removeProperty("--font-ui");
  if (family && (url || !isOwn)) {
    const usual = getComputedStyle(root).getPropertyValue("--font-ui");
    root.style.setProperty("--font-ui", `${family}, ${usual}`);
    style.setProperty("font-family", `${family}, var(--font-ui)`, "important");
  } else style.removeProperty("font-family");
};

export const applyCustomSystemCSS = () =>
  setStyle(
    OWN_STYLE,
    ConfigService.getReaderConfig("isCustomSystemCSS") === "yes"
      ? ConfigService.getReaderConfig("customSystemCSS") || ""
      : ""
  );

let pictureTurn = 0;

export const applyAppBackgroundImage = async (): Promise<void> => {
  const turn = ++pictureTurn;
  const { style } = document.getElementById("root")!;
  // Merged with the page behind it, the window is see-through.
  style.backgroundColor =
    ConfigService.getReaderConfig("isMergeWord") === "yes"
      ? "transparent"
      : "var(--app-bg)";
  const id: string = ConfigService.getReaderConfig("appBackgroundImage") || "";
  const url =
    id &&
    (await BackgroundUtil.loadImage(
      id,
      BackgroundUtil.getImageMeta(id)?.extension
    ));
  if (turn !== pictureTurn) return;
  style.backgroundImage = url ? `url("${url}")` : "";
  style.backgroundSize = url ? "cover" : "";
  style.backgroundPosition = url ? "center" : "";
  style.backgroundAttachment = url ? "fixed" : "";
};
