/** The languages a translation can be in, each in its own name. */

// ISO 639-1, and a few more that apps are translated into.
const CODES =
  "aa ab af ak am an ar as av ay az ba be bg bm bn bo br bs ca ce ch co cr cs cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn nr nv ny oc oj om or os pa pi pl ps pt pt-BR qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh-CN zh-TW zu ast ckb fil hsb yue";

/** The language's own name, or its English one where the browser has none. */
export const nameLanguage = (code: string): string => {
  for (const locale of [code, "en"]) {
    try {
      const names = new Intl.DisplayNames([locale], {
        type: "language",
        fallback: "none",
      });
      // Without its own names, the browser takes those of another language.
      const isKnown =
        names.resolvedOptions().locale.split("-")[0] === locale.split("-")[0];
      const name = isKnown && names.of(code);
      if (name) return name[0].toLocaleUpperCase(locale) + name.slice(1);
    } catch {
      // Not a language.
    }
  }
  return code;
};

export interface NamedLanguage {
  value: string;
  label: string;
}

let known: NamedLanguage[] | null = null;

/** By name. `extra` is one that must be among them. */
export const listLanguages = (extra?: string): NamedLanguage[] => {
  const toChoice = (value: string) => ({ value, label: nameLanguage(value) });
  known ??= CODES.split(" ").map(toChoice);
  const all =
    extra && !known.some(({ value }) => value === extra)
      ? [...known, toChoice(extra)]
      : known;
  return [...all].sort((a, b) => a.label.localeCompare(b.label));
};
