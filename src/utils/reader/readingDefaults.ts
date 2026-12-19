import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import loraUrl from "@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url";
import loraItalicUrl from "@fontsource-variable/lora/files/lora-latin-wght-italic.woff2?url";

// Lora ships with the app (it is also the UI's reading face), so it can be
// the default book font without the download Koodo's font list needs.
export const BUNDLED_READING_FONT = "Lora";
export const BUNDLED_READING_FONT_LABEL = "Lora (built in)";

const DEFAULTS_FLAG = "ebuckReadingDefaults";

// Run once per install: a reader who has never chosen a book font gets Lora.
// A later choice of "Built-in font" stores "", and the flag keeps us from
// putting Lora back.
export const applyReadingDefaults = () => {
  if (localStorage.getItem(DEFAULTS_FLAG)) return;
  localStorage.setItem(DEFAULTS_FLAG, "1");
  if (!ConfigService.getReaderConfig("fontFamily")) {
    ConfigService.setReaderConfig("fontFamily", BUNDLED_READING_FONT);
  }
};

// Make the bundled Lora available inside the book's document.
export const injectBundledReadingFont = (doc: Document | null | undefined) => {
  if (!doc?.head || doc.getElementById("ebuck-reading-font")) return;
  const style = doc.createElement("style");
  style.id = "ebuck-reading-font";
  style.textContent = `
@font-face { font-family: "${BUNDLED_READING_FONT}"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("${new URL(loraUrl, window.location.href).href}") format("woff2"); }
@font-face { font-family: "${BUNDLED_READING_FONT}"; font-style: italic; font-weight: 400 700; font-display: swap; src: url("${new URL(loraItalicUrl, window.location.href).href}") format("woff2"); }`;
  doc.head.appendChild(style);
};
