/** Rules for the text of books, as they are stored. */
import { ConfigService } from "../../../utils/core";

const LIST = "textRuleList";
const RULES = "textRules";

export type RuleType = "replace" | "delete" | "highlight";

export interface Rule {
  id: string;
  type: RuleType;
  pattern: string;
  matchType: "plain" | "regex";
  scope: "all" | "book";
  /** Only of the type or scope they belong to. */
  replacement?: string;
  highlightStyle?: string;
  highlightColor?: string;
  bookKey?: string;
  bookName?: string;
}

export const readRules = (): Rule[] =>
  ConfigService.getAllListConfig(LIST).flatMap(
    (id) => ConfigService.getObjectConfig(id, RULES, null) ?? []
  );

export const saveRule = (rule: Rule) => {
  ConfigService.setObjectConfig(rule.id, rule, RULES);
  if (!ConfigService.getAllListConfig(LIST).includes(rule.id))
    ConfigService.setListConfig(rule.id, LIST);
};

export const deleteRule = (id: string) => {
  ConfigService.deleteListConfig(id, LIST);
  ConfigService.deleteObjectConfig(id, RULES);
};

export const isRegex = (pattern: string): boolean => {
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
};
