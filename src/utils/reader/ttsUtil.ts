/** The user's rules for text that is read aloud. */
import type { TextRule } from "./textRules";

type Change = (text: string) => string;

const toChange = (rule: TextRule): Change | null => {
  const { type, matchType, pattern, replacement } = rule;
  if (!pattern || (type !== "replace" && type !== "delete")) return null;
  const next = type === "replace" ? replacement || "" : "";
  if (matchType !== "regex") return (text) => text.split(pattern).join(next);
  try {
    const expression = new RegExp(pattern, "g");
    return (text) => text.replace(expression, next);
  } catch {
    return null;
  }
};

class TTSUtil {
  private static changes: Change[] = [];

  static setTextRules(rules: TextRule[]) {
    this.changes = rules.flatMap((rule) => toChange(rule) ?? []);
  }

  static applyTextRules(text: string): string {
    return this.changes.reduce((soFar, change) => change(soFar), text);
  }
}

export default TTSUtil;
