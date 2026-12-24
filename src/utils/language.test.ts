import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pickLanguage, readSavedLanguage } from "./language";

const files = readdirSync(new URL("../assets/locales", import.meta.url)).map(
  (name) => name.replace(".json", "")
);

describe("the language of a first start", () => {
  it.each([
    ["en-GB", "en"],
    ["de-AT", "de"],
    ["de", "de"],
    ["zh", "zhCN"],
    ["zh-CN", "zhCN"],
    ["zh-SG", "zhCN"],
    ["zh-Hans-CN", "zhCN"],
    ["zh-Hans-HK", "zhCN"],
    ["zh-TW", "zhTW"],
    ["zh-HK", "zhTW"],
    ["zh-Hant", "zhTW"],
    ["zh-Hant-HK", "zhTW"],
    ["zh-MO", "zhMO"],
    ["zh-Hant-MO", "zhMO"],
    ["pt", "ptBR"],
    ["pt-BR", "ptBR"],
    ["pt-PT", "pt"],
    ["pt-AO", "pt"],
    ["fi-FI", "fi"],
    ["fil-PH", "tl"],
    ["tl-PH", "tl"],
    ["ko-KR", "ko"],
    ["sr-Latn-RS", "sr"],
    ["xx", "en"],
    ["", "en"],
    ["not a language", "en"],
  ])("%s is %s", (wanted, code) => {
    expect(pickLanguage(wanted, files)).toBe(code);
  });

  it("reads codes of old versions", () => {
    expect(["zh", "cht", "ptBR", "", undefined].map(readSavedLanguage)).toEqual(
      ["zhCN", "zhTW", "ptBR", "", ""]
    );
  });
});
