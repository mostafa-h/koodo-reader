import { useId, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { AppConfig, ConfigService } from "../../../utils/core";
import { AddBar, Empty, Row, SectionTitle, SmallButton } from "../parts";
import { usePageForm } from "../parts/usePageForm";
import "./chapterSetting.css";

const LIST = "txtParserList";
const PARSERS = "txtParsers";

interface Parser {
  label: string;
  /** The name as well. */
  value: string;
  regex: string;
}

const readParsers = (): Parser[] =>
  ConfigService.getAllListConfig(LIST).flatMap(
    (name) => ConfigService.getObjectConfig(name, PARSERS, null) ?? []
  );

const removeParser = (name: string) => {
  ConfigService.deleteListConfig(name, LIST);
  ConfigService.deleteObjectConfig(name, PARSERS);
};

/** A new name takes the place of the old one. */
const saveParser = (parser: Parser, old?: Parser) => {
  const names: string[] = ConfigService.getAllListConfig(LIST);
  if (old && old.value !== parser.value) {
    ConfigService.setAllListConfig(
      names.map((name) => (name === old.value ? parser.value : name)),
      LIST
    );
    ConfigService.deleteObjectConfig(old.value, PARSERS);
  } else if (!old) ConfigService.setListConfig(parser.value, LIST);
  ConfigService.setObjectConfig(parser.value, parser, PARSERS);
};

interface FormProps {
  parser?: Parser;
  onDone: () => void;
  onCancel: () => void;
}

const ParserForm = ({ parser, onDone, onCancel }: FormProps) => {
  const { t } = useTranslation();
  const id = useId();
  const [name, setName] = useState(parser?.label ?? "");
  const [regex, setRegex] = useState(parser?.regex ?? "");

  const save = () => {
    const value = name.trim();
    const expression = regex.trim();
    const isTaken =
      value !== parser?.value &&
      ConfigService.getAllListConfig(LIST).includes(value);
    const problem = !value
      ? "Please enter parser name"
      : !expression
        ? "Please enter parser regex"
        : isTaken && "Parser name already exists";
    if (problem) {
      toast.error(t(problem));
      return;
    }
    saveParser({ label: value, value, regex: expression }, parser);
    toast.success(
      t(parser ? "Modification successful" : "Addition successful")
    );
    onDone();
  };

  return (
    <div className="setting-form">
      <div className="ui-field">
        <label htmlFor={`${id}-name`}>{t("Parser name")}</label>
        <input
          id={`${id}-name`}
          type="text"
          placeholder={t("Please enter parser name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-regex`}>{t("Parser regex")}</label>
        <input
          id={`${id}-regex`}
          type="text"
          spellCheck={false}
          placeholder={String(
            t(
              "Regex example: ^(Chapter|Part|Book|CHAPTER|PART|BOOK)\\b.*$",
              { nsSeparator: false }
            )
          )}
          value={regex}
          onChange={(event) => setRegex(event.target.value)}
        />
      </div>
      <div className="setting-buttons">
        <SmallButton onClick={onCancel}>{t("Cancel")}</SmallButton>
        <SmallButton isMain onClick={save}>
          {parser ? t("Save") : t("Add")}
        </SmallButton>
      </div>
    </div>
  );
};

const Regex = ({ children }: { children: string }) => (
  <span className="parser-regex" title={children}>
    {children}
  </span>
);

const ChapterSetting = () => {
  const { t } = useTranslation();
  const [parsers, setParsers] = useState(readParsers);
  const { form, topRef, open, close } = usePageForm<Parser | undefined>();

  return (
    <>
      <div ref={topRef}>
        {form && (
          <ParserForm
            key={form.count}
            parser={form.value}
            onCancel={close}
            onDone={() => {
              setParsers(readParsers());
              close();
            }}
          />
        )}
      </div>
      <SectionTitle>{t("Built-in parsers")}</SectionTitle>
      {AppConfig.ContentRegxConfig.map(({ value, label, subtitle, regex }) => (
        <Row
          key={value}
          title={t(label)}
          note={`(${t(subtitle)})`}
          hint={regex && <Regex>{regex}</Regex>}
        />
      ))}
      <SectionTitle>{t("Custom parsers")}</SectionTitle>
      {!parsers.length && <Empty>{t("No custom parsers added")}</Empty>}
      {parsers.map((parser) => (
        <Row
          key={parser.value}
          title={parser.label}
          hint={<Regex>{parser.regex}</Regex>}
        >
          <span className="setting-buttons">
            <SmallButton onClick={() => open(parser)}>{t("Edit")}</SmallButton>
            <SmallButton
              onClick={() => {
                removeParser(parser.value);
                if (form?.value?.value === parser.value) close();
                setParsers(readParsers());
                toast.success(t("Deletion successful"));
              }}
            >
              {t("Delete")}
            </SmallButton>
          </span>
        </Row>
      ))}
      <AddBar>
        <SmallButton onClick={() => open(undefined)}>
          {t("Add TXT parser")}
        </SmallButton>
      </AddBar>
    </>
  );
};

export default ChapterSetting;
