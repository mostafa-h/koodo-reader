/** The app's texts. The keys are the English texts (assets/locales/en.json). */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import english from "./assets/locales/en.json";

const NAMESPACE = "translation";

/** Loaded when they are chosen. */
const files = import.meta.glob<Record<string, string>>(
  ["./assets/locales/*.json", "!./assets/locales/en.json"],
  { import: "default" }
);

i18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  load: "currentOnly",
  resources: { en: { [NAMESPACE]: english } },
  defaultNS: NAMESPACE,
  // The keys are whole sentences, with dots and colons.
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  // React escapes.
  interpolation: { escapeValue: false },
  // Ready at once; everything it needs is here.
  initImmediate: false,
  react: { useSuspense: false, bindI18nStore: "added removed" },
});

/** The app's code "zhCN" stands for the file "zh-CN". */
const readTexts = async (code: string) => {
  const name = code.replace(/^([a-z]{2})([A-Z]{2})$/, "$1-$2");
  const texts = await files[`./assets/locales/${name}.json`]?.();
  if (!texts || name === code) return texts;
  // Such a code has no plural rules, so i18next looks for the plain key.
  const plain = Object.entries(texts)
    .filter(([key]) => key.endsWith("_other"))
    .map(([key, text]) => [key.replace(/_other$/, ""), text]);
  return { ...Object.fromEntries(plain), ...texts };
};

let wanted = "en";

/** Shows the app in this language; English when there is no such one. */
export const changeLanguage = async (code: string): Promise<void> => {
  wanted = code;
  let shown = code;
  if (!i18n.hasResourceBundle(code, NAMESPACE)) {
    try {
      const texts = await readTexts(code);
      if (texts) i18n.addResourceBundle(code, NAMESPACE, texts);
      else shown = "en";
    } catch (error) {
      console.error("The texts of this language could not be loaded", error);
      shown = "en";
    }
  }
  // Another one may have been chosen while this one was loading.
  if (wanted === code) await i18n.changeLanguage(shown);
};

export default i18n;
