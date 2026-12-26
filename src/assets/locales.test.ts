/** Every language has every text, with the marks of the English one. */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const folder = new URL("./locales/", import.meta.url);
const read = (file: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(file, folder), "utf8"));

const PLURAL = /_(zero|one|two|few|many|other)$/;
const english = read("en.json");
const keys = Object.keys(english);
const texts = keys.filter((key) => !PLURAL.test(key));
/** Texts that English has in more than one form. */
const counted = [
  ...new Set(keys.filter((key) => PLURAL.test(key)).map((key) => key.replace(PLURAL, ""))),
];
const marks = (text: string) => [...new Set(text.match(/\{\{\w+\}\}/g))].sort();

/** The forms a language needs; "many" is for millions in some, "other" can be the plain key. */
const formsOf = (language: string): string[] =>
  new Intl.PluralRules(language)
    .resolvedOptions()
    .pluralCategories.filter(
      (form) => !(form === "many" && ["es", "fr", "it"].includes(language))
    );

describe.each(
  readdirSync(folder)
    .filter((file) => file !== "en.json")
    .map((file) => file.replace(".json", ""))
)("texts in %s", (language) => {
  const own = read(`${language}.json`);

  it("are all there, and no others", () => {
    expect(texts.filter((key) => !own[key]?.trim())).toEqual([]);
    expect(
      Object.keys(own).filter(
        (key) =>
          !texts.includes(key) &&
          !(counted.includes(key.replace(PLURAL, "")) && PLURAL.test(key))
      )
    ).toEqual([]);
  });

  it("have every form for numbers", () => {
    const missing = counted.flatMap((key) =>
      formsOf(language)
        .filter((form) => !own[`${key}_${form}`] && !(form === "other" && own[key]))
        .map((form) => `${key}_${form}`)
    );
    expect(missing).toEqual([]);
  });

  it("keep their marks", () => {
    const wrong = Object.keys(own).filter((key) => {
      const wanted = marks(key.replace(PLURAL, ""));
      const has = marks(own[key]);
      // "One book" needs no number.
      const free = /_(zero|one|two)$/.test(key) ? ["{{count}}"] : [];
      return (
        has.some((mark) => !wanted.includes(mark) && mark !== "{{count}}") ||
        wanted.some((mark) => !has.includes(mark) && !free.includes(mark))
      );
    });
    expect(wrong).toEqual([]);
  });
});
