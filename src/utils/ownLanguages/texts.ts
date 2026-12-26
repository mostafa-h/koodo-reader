/** The app's texts as someone translates them: what there is, and in which forms. */
import english from "../../assets/locales/en.json";

export type Texts = Record<string, string>;

export interface Entry {
  /** The key in a file of texts. */
  key: string;
  english: string;
  /** Numbers this form of the text is for: "2, 3, 4…". */
  numbers?: string;
}

const ENGLISH: Texts = english;
const FORM = /_(zero|one|two|few|many|other)$/;
const ALL_FORMS = ["zero", "one", "two", "few", "many", "other"];

/** Texts with a number, which have forms. */
const COUNTED = new Set(
  Object.keys(ENGLISH)
    .filter((key) => FORM.test(key))
    .map((key) => key.replace(FORM, ""))
);

const own = (texts: Record<string, unknown>, key: string): unknown =>
  Object.hasOwn(texts, key) ? texts[key] : undefined;

const rulesOf = (language: string): Intl.PluralRules => {
  try {
    return new Intl.PluralRules(language);
  } catch {
    return new Intl.PluralRules("en");
  }
};

const formsOf = (rules: Intl.PluralRules): string[] => {
  const { pluralCategories } = rules.resolvedOptions();
  return ALL_FORMS.filter((form) =>
    pluralCategories.includes(form as Intl.LDMLPluralRule)
  );
};

/** Some languages have a form for millions or for parts only. */
const EXAMPLES = [...Array.from({ length: 200 }, (_, i) => i), 1e6, 1.5];
const SHOWN_EXAMPLES = 3;

const describeForm = (rules: Intl.PluralRules, form: string): string => {
  const numbers = EXAMPLES.filter((number) => rules.select(number) === form);
  // Zero is an example only where there is no better one.
  const shown = numbers
    .filter((number) => number || numbers.length === 1)
    .slice(0, SHOWN_EXAMPLES);
  return shown.join(", ") + (numbers.length > SHOWN_EXAMPLES ? "…" : "");
};

/** Every text to translate into this language, in the order of en.json. */
export const listEntries = (language: string): Entry[] => {
  const rules = rulesOf(language);
  const forms = formsOf(rules).map((form) => ({
    form,
    numbers: describeForm(rules, form),
  }));
  const done = new Set<string>();
  return Object.keys(ENGLISH).flatMap((key): Entry[] => {
    const base = key.replace(FORM, "");
    if (!COUNTED.has(base)) return [{ key, english: ENGLISH[key] }];
    if (done.has(base)) return [];
    done.add(base);
    const other = ENGLISH[`${base}_other`] ?? ENGLISH[base] ?? base;
    return forms.map(({ form, numbers }) => ({
      key: `${base}_${form}`,
      english: (form === "one" && ENGLISH[`${base}_one`]) || other,
      numbers: forms.length > 1 ? numbers : undefined,
    }));
  });
};

const marksIn = (text: string): string[] => [
  ...new Set(text.match(/\{\{.*?\}\}/g) ?? []),
];

const COUNT = "{{count}}";

/** The marks a translation needs, when it hasn't got just those. */
export const findWrongMarks = (key: string, text: string): string[] => {
  const base = key.replace(FORM, "");
  const isCounted = COUNTED.has(base);
  const wanted = marksIn(isCounted ? base : ENGLISH[key]);
  const has = marksIn(text);
  // "One book" needs no number.
  const canDrop = isCounted && /_(zero|one|two)$/.test(key) ? COUNT : "";
  const isRight =
    has.every((mark) => wanted.includes(mark)) &&
    wanted.every((mark) => has.includes(mark) || mark === canDrop);
  return isRight ? [] : wanted.length ? wanted : has;
};

/** False when the English text is shown in its place. */
export const isUsable = (key: string, text: string | undefined): boolean =>
  !!text?.trim() && !findWrongMarks(key, text).length;

/**
 * Only the app's own texts, without empty ones, in the forms of the language.
 * A plain key stands for all forms that aren't there.
 */
export const pickTexts = (
  source: Record<string, unknown>,
  language: string
): Texts => {
  const picked: Texts = {};
  for (const { key } of listEntries(language)) {
    const base = key.replace(FORM, "");
    const text =
      own(source, key) ??
      (COUNTED.has(base) ? own(source, base) : undefined) ??
      // The form for millions, which files can leave out.
      (/^(es|fr|it|pt|ca)\b/.test(language) && key.endsWith("_many")
        ? own(source, `${base}_other`)
        : undefined);
    if (typeof text === "string" && text.trim()) picked[key] = text;
  }
  return picked;
};

/** For the app: every key; "" where English is shown. */
export const toShownTexts = (texts: Texts, language: string): Texts => ({
  ...Object.fromEntries(Object.keys(ENGLISH).map((key) => [key, ""])),
  ...Object.fromEntries(
    listEntries(language).map(({ key }) => {
      const text = own(texts, key) as string | undefined;
      return [key, isUsable(key, text) ? text! : ""];
    })
  ),
});

/** For a file: every key, "" where nothing is translated. */
export const toFileTexts = (texts: Texts, language: string): Texts =>
  Object.fromEntries(
    listEntries(language).map(({ key }) => [
      key,
      (own(texts, key) as string) ?? "",
    ])
  );
