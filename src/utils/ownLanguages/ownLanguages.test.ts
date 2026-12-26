import { describe, expect, it } from "vitest";
import english from "../../assets/locales/en.json";
import {
  guessLanguage,
  readLanguageFile,
  toFileContent,
  toFileName,
} from "./file";
import { nameLanguage } from "./languageNames";
import { findFreeName, makeLanguageId, readLanguageCode } from "./store";
import {
  findWrongMarks,
  isUsable,
  listEntries,
  pickTexts,
  toFileTexts,
  toShownTexts,
} from "./texts";

const HEAD = { app: "ebuck readeer", type: "language", version: 1 };
const FILE = {
  ...HEAD,
  language: "fi",
  name: "Suomi",
  texts: { Setting: "Asetukset" },
};
const read = (value: unknown) => readLanguageFile(JSON.stringify(value));

describe("reading a file", () => {
  it("knows its own files", () => {
    expect(read(FILE)).toEqual({
      texts: FILE.texts,
      head: { language: "fi", name: "Suomi" },
    });
    expect(read({ ...FILE, name: " " })?.head?.name).toBe("fi");
  });

  it("takes plain texts", () => {
    expect(read({ Setting: "Asetukset" })).toEqual({
      texts: { Setting: "Asetukset" },
    });
    expect(read({ "{{count}} books_few": "knihy {{count}}" })).not.toBeNull();
  });

  it.each([
    ["no texts", { ...FILE, texts: null }],
    ["only empty ones", { ...FILE, texts: { Setting: " " } }],
    ["none of the app", { a: "1" }],
    ["no language", { ...FILE, language: undefined }],
    ["an odd language", { ...FILE, language: "../x" }],
    ["a list", ["Setting"]],
    ["nothing", null],
  ])("refuses one with %s", (_, value) => {
    expect(read(value)).toBeNull();
  });

  it("refuses what is no JSON, and does nothing for odd keys", () => {
    expect(readLanguageFile("no json")).toBeNull();
    expect(readLanguageFile('{"__proto__":{"Setting":"x"}}')).toBeNull();
    expect(({} as any).Setting).toBeUndefined();
  });

  it("reads what it writes", () => {
    const own = {
      id: "fi-x-abc123",
      language: "fi",
      name: "Suomi",
      texts: { Setting: "Asetukset" },
    };
    const file = readLanguageFile(toFileContent(own))!;
    expect(file.head).toEqual({ language: "fi", name: "Suomi" });
    expect(pickTexts(file.texts, "fi")).toEqual(own.texts);
  });

  it("makes names that a file can have", () => {
    expect(toFileName("Suomi")).toBe("ebuck-readeer-language-Suomi.json");
    expect(toFileName('a/b:c"')).toBe("ebuck-readeer-language-a b c.json");
    expect(toFileName("?")).toBe("ebuck-readeer-language-translation.json");
  });

  it.each([
    ["fi.json", "fi"],
    ["zh-CN.json", "zh-CN"],
    ["pt_BR.json", "pt-BR"],
    ["texts-fi.json", "fi"],
    ["My words.json", ""],
  ])("guesses the language of %s", (name, code) => {
    expect(guessLanguage(name)).toBe(code);
  });
});

describe("the texts taken", () => {
  it("are the app's own, and only strings", () => {
    expect(
      pickTexts(
        {
          Setting: "Asetukset",
          Cancel: 5,
          Close: "",
          other: "x",
          toString: "y",
        },
        "fi"
      )
    ).toEqual({ Setting: "Asetukset" });
  });

  it("have the forms of the language", () => {
    const forms = (language: string) =>
      listEntries(language)
        .filter(({ key }) => key.startsWith("{{count}} books_"))
        .map(({ key, english, numbers }) => [
          key.split("_")[1],
          english,
          numbers,
        ]);
    expect(forms("ja")).toEqual([["other", "{{count}} books", undefined]]);
    expect(forms("fi")).toEqual([
      ["one", "{{count}} book", "1"],
      ["other", "{{count}} books", "2, 3, 4…"],
    ]);
    expect(forms("cs").map(([form]) => form)).toEqual([
      "one",
      "few",
      "many",
      "other",
    ]);
  });

  it("use a plain key for forms that aren't there, but not for empty ones", () => {
    const base = "{{count}} books";
    expect(
      pickTexts({ [base]: "{{count}} n", [`${base}_one`]: "yksi" }, "fi")
    ).toEqual({ [`${base}_one`]: "yksi", [`${base}_other`]: "{{count}} n" });
    expect(
      pickTexts({ [base]: "{{count}} n", [`${base}_one`]: "" }, "fi")
    ).toEqual({ [`${base}_other`]: "{{count}} n" });
  });

  it("go into a file with every key, in the app's order", () => {
    const texts = toFileTexts({ Setting: "Asetukset" }, "fi");
    const plain = (keys: string[]) =>
      keys.filter((key) => key in english && !/_/.test(key));
    expect(plain(Object.keys(texts))).toEqual(
      Object.keys(english).filter((key) => key in texts && !/_/.test(key))
    );
    expect(texts.Setting).toBe("Asetukset");
    expect(texts.Delete).toBe("");
  });
});

describe("marks", () => {
  const KEY = "{{count}} selected";
  it("have to be those of the English text", () => {
    expect(findWrongMarks(KEY, "valittu")).toEqual(["{{count}}"]);
    expect(findWrongMarks(KEY, "{{coun}} valittu")).toEqual(["{{count}}"]);
    expect(findWrongMarks(KEY, "{{count}} valittu {{x}}")).toEqual([
      "{{count}}",
    ]);
    expect(findWrongMarks(KEY, "valittu: {{count}}")).toEqual([]);
    expect(findWrongMarks("Setting", "{{x}}")).toEqual(["{{x}}"]);
  });

  it("can go without the number for one", () => {
    const base = "Imported {{count}} books";
    expect(isUsable(`${base}_one`, "Yksi kirja")).toBe(true);
    expect(isUsable(`${base}_other`, "Kirjoja")).toBe(false);
  });

  it("show English when they are wrong", () => {
    const shown = toShownTexts(
      { [KEY]: "valittu", Setting: "Asetukset" },
      "fi"
    );
    expect(shown[KEY]).toBe("");
    expect(shown.Setting).toBe("Asetukset");
    expect(shown.Delete).toBe("");
  });
});

describe("ids", () => {
  it.each(["fi", "pt-BR", "zh-Hant-TW", "ast"])(
    "are tags of %s",
    (language) => {
      const id = makeLanguageId(language);
      expect(id).toMatch(new RegExp(`^${language}-x-[a-z0-9]{6}$`));
      // i18next and Intl take it as it is.
      expect(Intl.getCanonicalLocales(id)).toEqual([id]);
      expect(new Intl.PluralRules(id).resolvedOptions().locale).toMatch(
        language.slice(0, 2)
      );
    }
  );

  it("need a code of a language", () => {
    expect(
      ["fi", "PT-br", "zh-CN", "fi-x-abc", "x", "../a", "a b", 5, null].map(
        readLanguageCode
      )
    ).toEqual(["fi", "pt-BR", "zh-CN", "", "", "", "", "", ""]);
  });

  it("have names of their own", () => {
    expect(nameLanguage("fi")).toBe("Suomi");
    expect(nameLanguage("de")).toBe("Deutsch");
    expect(findFreeName("Suomi", ["Suomi", "Suomi 2"])).toBe("Suomi 3");
    expect(findFreeName("Suomi", [])).toBe("Suomi");
  });
});
