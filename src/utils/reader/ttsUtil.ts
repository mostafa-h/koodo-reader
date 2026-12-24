import type { TextRule } from "./textRules";

const escapeRegExp = (pattern: string) =>
  pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class TTSUtil {
  // 听书文本规则（replace / delete），朗读前应用到文本
  static textRules: TextRule[] = [];
  // 设置听书文本规则（仅 replace / delete 生效）
  static setTextRules(rules: TextRule[]) {
    this.textRules = rules.filter(
      (rule) => rule.type === "replace" || rule.type === "delete"
    );
  }
  // 对文本应用替换 / 删除规则
  static applyTextRules(text: string): string {
    if (!text || this.textRules.length === 0) return text;
    let result = text;
    for (const rule of this.textRules) {
      try {
        const regex =
          rule.matchType === "regex"
            ? new RegExp(rule.pattern, "g")
            : new RegExp(escapeRegExp(rule.pattern), "g");
        if (rule.type === "delete") {
          result = result.replace(regex, "");
        } else {
          // regex 模式保留 $1 分组引用（由 String.replace 原生处理）；
          // plain 模式转义 $ 防止被解释为分组引用
          const replacement =
            rule.matchType === "regex"
              ? rule.replacement || ""
              : (rule.replacement || "").replace(/\$/g, "$$$$");
          result = result.replace(regex, replacement);
        }
      } catch (e) {
        console.error("Invalid text rule pattern:", rule.pattern, e);
      }
    }
    return result;
  }
}
export default TTSUtil;
