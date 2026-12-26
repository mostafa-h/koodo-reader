/** A translation as a file that can be passed on. */
import { APP_NAME } from "../../constants/brand";
import { readLanguageCode, type OwnLanguage } from "./store";
import { pickTexts, toFileTexts } from "./texts";

const TYPE = "language";
export const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_NAME_LENGTH = 60;

export const toFileName = (name: string): string => {
  const safe = name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").trim();
  return `ebuck-readeer-language-${safe || "translation"}.json`;
};

export const toFileContent = ({ language, name, texts }: OwnLanguage) =>
  JSON.stringify(
    {
      app: APP_NAME,
      type: TYPE,
      version: 1,
      language,
      name,
      texts: toFileTexts(texts, language),
    },
    null,
    2
  );

export interface LanguageFile {
  texts: Record<string, unknown>;
  /** Missing in files that hold only texts. */
  head?: { language: string; name: string };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** null when it isn't a translation of this app. */
export const readLanguageFile = (content: string): LanguageFile | null => {
  let file: unknown;
  try {
    file = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  if (!isRecord(file)) return null;
  const isOurs = file.app === APP_NAME && file.type === TYPE;
  const texts = isOurs ? file.texts : file;
  if (!isRecord(texts)) return null;

  const language = isOurs ? readLanguageCode(file.language) : "";
  if (isOurs && !language) return null;
  // Arabic has every form, so nothing is missed.
  if (!Object.keys(pickTexts(texts, language || "ar")).length) return null;
  if (!isOurs) return { texts };
  const name =
    typeof file.name === "string"
      ? file.name.trim().slice(0, MAX_NAME_LENGTH)
      : "";
  return { texts, head: { language, name: name || language } };
};

/** "ebuck-fi.json" or "zh-CN.json" may say which language it is. */
export const guessLanguage = (fileName: string): string => {
  const name = fileName.replace(/\.[^.]*$/, "");
  return (
    readLanguageCode(name.replace(/_/g, "-")) ||
    readLanguageCode(name.split(/[^a-z]/i).pop())
  );
};
