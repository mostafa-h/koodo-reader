/** The user's own translations, kept in the setting "customLanguages". */
import { ConfigService } from "../core";
import type { Texts } from "./texts";

const SETTING = "customLanguages";

export interface OwnLanguage {
  /** A language tag: "fi-x-abc123". Stored as `lang` when it is chosen. */
  id: string;
  /** Its code: "fi". */
  language: string;
  /** What the user calls it. */
  name: string;
  /** Only what is translated. */
  texts: Texts;
}

/** The code in its usual form, or "" when it isn't one of a language. */
export const readLanguageCode = (text: unknown): string => {
  if (typeof text !== "string" || !/^[a-z]{2,3}(-[a-z\d]{2,8})*$/i.test(text))
    return "";
  try {
    const { baseName } = new Intl.Locale(text);
    return baseName;
  } catch {
    return "";
  }
};

const ID_SIGNS = "abcdefghijklmnopqrstuvwxyz0123456789";

export const makeLanguageId = (language: string): string => {
  const signs = [...crypto.getRandomValues(new Uint8Array(6))].map(
    (number) => ID_SIGNS[number % ID_SIGNS.length]
  );
  return `${language}-x-${signs.join("")}`;
};

const isOwnLanguage = (value: any, id: string): value is OwnLanguage =>
  value?.id === id &&
  typeof value.name === "string" &&
  !!readLanguageCode(value.language) &&
  !!value.texts &&
  typeof value.texts === "object";

export const getOwnLanguage = (id: string): OwnLanguage | null => {
  const all = ConfigService.getAllObjectConfig(SETTING);
  return Object.hasOwn(all, id) && isOwnLanguage(all[id], id) ? all[id] : null;
};

/** By name. */
export const getOwnLanguages = (): OwnLanguage[] =>
  Object.entries(ConfigService.getAllObjectConfig(SETTING))
    .flatMap(([id, value]) => (isOwnLanguage(value, id) ? [value] : []))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Fails when the browser's storage is full. */
export const saveOwnLanguage = (language: OwnLanguage) =>
  ConfigService.setObjectConfig(language.id, language, SETTING, false);

export const deleteOwnLanguage = (id: string) => {
  const all = ConfigService.getAllObjectConfig(SETTING);
  delete all[id];
  ConfigService.setAllObjectConfig(all, SETTING);
};

/** The name, with a number when it is taken: "Suomi 2". */
export const findFreeName = (name: string, taken: string[]): string => {
  let free = name;
  for (let number = 2; taken.includes(free); number++)
    free = `${name} ${number}`;
  return free;
};
