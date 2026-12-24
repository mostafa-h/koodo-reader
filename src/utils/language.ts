/**
 * The app's language for a language of the browser ("pt-BR"). `files` are
 * the names of the text files; the app's code is the name without its dash.
 */
const OWN: Record<string, string> = {
  fil: "tl",
  pt: "pt-BR",
  "pt-PT": "pt",
  zh: "zh-CN",
  "zh-SG": "zh-CN",
  "zh-HK": "zh-TW",
};

/** Codes that were saved by old versions. */
const OLD_CODES: Record<string, string> = { zh: "zhCN", cht: "zhTW" };

export const readSavedLanguage = (code?: string): string =>
  OLD_CODES[code || ""] || code || "";

export const pickLanguage = (wanted: string, files: string[]): string => {
  let language = "";
  let script = "";
  let region = "";
  try {
    const locale = new Intl.Locale(wanted);
    ({ language, script = "", region = "" } = locale);
  } catch {
    // Not a language: English.
  }
  if (language === "zh" && script === "Hans") region = "CN";
  if (language === "zh" && script === "Hant" && region !== "MO") region = "TW";
  const full = region ? `${language}-${region}` : language;
  const file = [OWN[full], full, language, OWN[language]].find(
    (name) => name && files.includes(name)
  );
  return (file || "en").replace("-", "");
};
