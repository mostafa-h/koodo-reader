import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Modal } from "../../../../components/ui";
import { readTexts } from "../../../../i18n";
import {
  listLanguages,
  nameLanguage,
} from "../../../../utils/ownLanguages/languageNames";
import type { OwnLanguage } from "../../../../utils/ownLanguages/store";
import { confirmOnEnter } from "../../../../utils/ui/confirmOnEnter";
import { LANGUAGES } from "../choices";
import { sayProblem } from "./exportLanguage";

export interface NewLanguage {
  language: string;
  name: string;
  /** As they come: from a file or from another language. */
  texts: Record<string, unknown>;
}

interface Props {
  own: OwnLanguage[];
  /** The texts of a file that doesn't say which language it is. */
  imported?: Record<string, unknown>;
  guess?: string;
  onAdd: (added: NewLanguage) => void;
  onClose: () => void;
}

const AddLanguage = ({ own, imported, guess = "", onAdd, onClose }: Props) => {
  const { t } = useTranslation();
  const [language, setLanguage] = useState(guess);
  // null until the user types one.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const languages = useMemo(() => listLanguages(guess), [guess]);
  const name = typedName ?? (language && nameLanguage(language));

  const findTexts = async () =>
    imported ??
    own.find(({ id }) => id === start)?.texts ??
    (start && (await readTexts(start))) ??
    {};

  const add = async () => {
    if (!language || !name.trim() || isBusy) return;
    setIsBusy(true);
    try {
      const texts = (await findTexts()) || {};
      onAdd({ language, name: name.trim(), texts });
    } catch (error) {
      sayProblem(error);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title={t("Add a language")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button disabled={!language || !name.trim() || isBusy} onClick={add}>
            {t("Add")}
          </Button>
        </>
      }
    >
      <div className="ui-form">
        <label className="ui-field">
          {t("Language")}
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            <option value="" disabled>
              {t("Please select")}
            </option>
            {languages.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="ui-field">
          {t("Name of the language")}
          <input
            type="text"
            maxLength={60}
            value={name}
            onChange={(event) => setTypedName(event.target.value)}
            onKeyDown={confirmOnEnter(add)}
          />
        </label>
        {!imported && (
          <label className="ui-field">
            {t("Start with")}
            <select
              value={start}
              onChange={(event) => setStart(event.target.value)}
            >
              <option value="">{t("No texts")}</option>
              {LANGUAGES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              {own.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="ui-modal__muted">{t("Other texts stay in English.")}</p>
      </div>
    </Modal>
  );
};

export default AddLanguage;
