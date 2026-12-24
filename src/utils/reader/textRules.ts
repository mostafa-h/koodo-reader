import { ConfigService } from "../core";

/** Changes text before it is read aloud. */
export interface TextRule {
  id: string;
  scope: string;
  bookKey?: string;
  type: string;
  matchType?: string;
  pattern: string;
  replacement?: string;
}

/** The rules for all books and those for this one. */
export const getTextRules = (bookKey?: string): TextRule[] =>
  ConfigService.getAllListConfig("textRuleList")
    .map((id) => ConfigService.getObjectConfig(id, "textRules", null))
    .filter(
      (rule: TextRule | null): rule is TextRule =>
        !!rule &&
        (rule.scope === "all" || (!!bookKey && rule.bookKey === bookKey))
    );
