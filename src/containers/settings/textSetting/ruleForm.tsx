import { useEffect, useId, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService, HighlightUtil } from "../../../utils/core";
import BookUtil from "../../../utils/file/bookUtil";
import { SmallButton } from "../parts";
import HighlightChooser from "../parts/highlightChooser";
import { isRegex, saveRule, type Rule, type RuleType } from "./rules";

const highlights = new HighlightUtil(ConfigService);

/** The books by name; empty until they are read. */
const useBookNames = (): [key: string, name: string][] => {
  const books = useAppStore((s) => s.manager.books);
  const [names, setNames] = useState<[string, string][]>([]);
  useEffect(() => {
    let isGone = false;
    BookUtil.getBookNamesMapByKeys((books || []).map(({ key }) => key)).then(
      (map) => {
        if (isGone) return;
        setNames(
          Object.entries(map).sort(([, a], [, b]) =>
            a.localeCompare(b, undefined, { numeric: true })
          )
        );
      }
    );
    return () => {
      isGone = true;
    };
  }, [books]);
  return names;
};

interface Props {
  type: RuleType;
  /** None for a new one. */
  rule?: Rule;
  onDone: () => void;
  onCancel: () => void;
}

const RuleForm = ({ type, rule, onDone, onCancel }: Props) => {
  const { t } = useTranslation();
  const id = useId();
  const names = useBookNames();
  const [matchType, setMatchType] = useState(rule?.matchType ?? "plain");
  const [pattern, setPattern] = useState(rule?.pattern ?? "");
  const [replacement, setReplacement] = useState(rule?.replacement ?? "");
  const [highlight, setHighlight] = useState({
    styleType: rule?.highlightStyle || "background",
    color: rule?.highlightColor || "#F3C9C9",
  });
  /** A book's key, or "all". */
  const [scope, setScope] = useState(
    rule?.scope === "book" ? (rule.bookKey ?? "") : "all"
  );
  // The rule's book may be in the trash.
  const books =
    rule?.bookKey && !names.some(([key]) => key === rule.bookKey)
      ? [[rule.bookKey, rule.bookName ?? rule.bookKey], ...names]
      : names;

  const save = () => {
    const problem = !pattern.trim()
      ? "Please enter match pattern"
      : type === "replace" && !replacement.trim()
        ? "Please enter replacement"
        : !scope
          ? "Please select a book"
          : matchType === "regex" &&
            !isRegex(pattern.trim()) &&
            "Invalid regex pattern";
    if (problem) {
      toast.error(t(problem));
      return;
    }
    saveRule({
      id: rule?.id ?? String(Date.now()),
      type,
      pattern: pattern.trim(),
      matchType,
      ...(type === "replace" && { replacement: replacement.trim() }),
      ...(type === "highlight" && {
        highlightStyle: highlight.styleType,
        highlightColor: highlight.color,
      }),
      ...(scope === "all"
        ? { scope: "all" }
        : {
            scope: "book",
            bookKey: scope,
            bookName: books.find(([key]) => key === scope)?.[1] ?? "",
          }),
    });
    toast.success(t(rule ? "Modification successful" : "Addition successful"));
    onDone();
  };

  return (
    <div className="setting-form">
      <div className="ui-field">
        <label htmlFor={`${id}-type`}>{t("Match type")}</label>
        <select
          id={`${id}-type`}
          className="setting-select"
          value={matchType}
          onChange={(event) =>
            setMatchType(event.target.value as Rule["matchType"])
          }
        >
          <option value="plain">{t("Plain text")}</option>
          <option value="regex">{t("Regular expression")}</option>
        </select>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-pattern`}>{t("Match pattern")}</label>
        <input
          id={`${id}-pattern`}
          type="text"
          spellCheck={false}
          placeholder={t("Please enter match pattern")}
          value={pattern}
          onChange={(event) => setPattern(event.target.value)}
        />
      </div>
      {type === "replace" && (
        <div className="ui-field">
          <label htmlFor={`${id}-replacement`}>{t("Replacement")}</label>
          <input
            id={`${id}-replacement`}
            type="text"
            spellCheck={false}
            placeholder={t("Please enter replacement")}
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
          />
        </div>
      )}
      {type === "highlight" && (
        <div className="ui-field">
          <span>{t("Highlight style")}</span>
          <HighlightChooser
            label={t("Highlight style")}
            value={highlight}
            preview={highlights.buildHighlightPreviewStyle}
            onChange={setHighlight}
          />
        </div>
      )}
      <div className="ui-field">
        <label htmlFor={`${id}-scope`}>{t("Scope")}</label>
        <select
          id={`${id}-scope`}
          className="setting-select"
          value={scope}
          onChange={(event) => setScope(event.target.value)}
        >
          <option value="all">{t("All books")}</option>
          {books.map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="setting-buttons">
        <SmallButton onClick={onCancel}>{t("Cancel")}</SmallButton>
        <SmallButton isMain onClick={save}>
          {rule ? t("Save") : t("Add")}
        </SmallButton>
      </div>
    </div>
  );
};

export default RuleForm;
