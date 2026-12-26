import i18next from "i18next";
import ReadingTimeUtil from "./core/readingTimeUtil";

const baseOf = (locale: string) => locale.split("-")[0].toLowerCase();

/**
 * For dates: the app's language. Undefined, the browser's own way, when that is
 * the same language: British dates stay British.
 */
export const getShownDateLocale = (): string | undefined => {
  const { language } = i18next;
  if (
    !language ||
    baseOf(ReadingTimeUtil.getDateLocale(language)) ===
      baseOf(navigator.language)
  )
    return undefined;
  return ReadingTimeUtil.getDateLocale(language);
};
