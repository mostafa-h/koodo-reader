import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { AppConfig, ConfigService, HighlightUtil } from "../../../utils/core";
import { AddBar, Empty, Row, SectionTitle, SmallButton } from "../parts";
import { usePageForm } from "../parts/usePageForm";
import RuleForm from "./ruleForm";
import { deleteRule, readRules, type Rule, type RuleType } from "./rules";

const highlights = new HighlightUtil(ConfigService);

const GROUPS: { type: RuleType; title: string; empty: string; add: string }[] =
  [
    {
      type: "replace",
      title: "Replacement rules",
      empty: "No replacement rules added",
      add: "Add replacement rule",
    },
    {
      type: "delete",
      title: "Deletion rules",
      empty: "No deletion rules added",
      add: "Add deletion rule",
    },
    {
      type: "highlight",
      title: "Highlight rules",
      empty: "No highlight rules added",
      add: "Add highlight rule",
    },
  ];

/** What a rule does and where, in small letters. */
const RuleDetails = ({ rule }: { rule: Rule }) => {
  const { t } = useTranslation();
  const style = AppConfig.HighlightStyleTypes.find(
    ({ value }) => value === rule.highlightStyle
  );
  return (
    <>
      {rule.type === "replace" && (
        <>
          {t("Replacement")}: {rule.replacement}
          <br />
        </>
      )}
      {rule.type === "highlight" && (
        <>
          <span
            className="tts-highlight-sample"
            aria-hidden="true"
            style={highlights.buildHighlightPreviewStyle(
              rule.highlightStyle || "background",
              rule.highlightColor || "#F3C9C9"
            )}
          >
            Aa
          </span>{" "}
          {t("Highlight style")}: {t(style?.label ?? "Highlight background")}
          <br />
        </>
      )}
      {t("Scope")}:{" "}
      {rule.scope === "book" ? rule.bookName || rule.bookKey : t("All books")}
    </>
  );
};

const TextSetting = () => {
  const { t } = useTranslation();
  const [rules, setRules] = useState(readRules);
  const { form, topRef, open, close } = usePageForm<{
    type: RuleType;
    rule?: Rule;
  }>();

  return (
    <>
      <div ref={topRef}>
        {form && (
          <RuleForm
            key={form.count}
            {...form.value}
            onCancel={close}
            onDone={() => {
              setRules(readRules());
              close();
            }}
          />
        )}
      </div>
      {GROUPS.map(({ type, title, empty }) => {
        const list = rules.filter((rule) => rule.type === type);
        return (
          <section key={type}>
            <SectionTitle>{t(title)}</SectionTitle>
            {!list.length && <Empty>{t(empty)}</Empty>}
            {list.map((rule) => (
              <Row
                key={rule.id}
                title={rule.pattern}
                note={`(${t(rule.matchType === "regex" ? "Regular expression" : "Plain text")})`}
                hint={<RuleDetails rule={rule} />}
              >
                <span className="setting-buttons">
                  <SmallButton onClick={() => open({ type, rule })}>
                    {t("Edit")}
                  </SmallButton>
                  <SmallButton
                    onClick={() => {
                      deleteRule(rule.id);
                      if (form?.value.rule?.id === rule.id) close();
                      setRules(readRules());
                      toast.success(t("Deletion successful"));
                    }}
                  >
                    {t("Delete")}
                  </SmallButton>
                </span>
              </Row>
            ))}
          </section>
        );
      })}
      <AddBar>
        {GROUPS.map(({ type, add }) => (
          <SmallButton key={type} onClick={() => open({ type })}>
            {t(add)}
          </SmallButton>
        ))}
      </AddBar>
    </>
  );
};

export default TextSetting;
