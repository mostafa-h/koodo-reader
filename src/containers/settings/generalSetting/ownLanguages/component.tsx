import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Question } from "../../../../components/dialogs/deleteDialog/component";
import { IconButton } from "../../../../components/ui";
import { loadOwnLanguage } from "../../../../i18n";
import { pickFiles } from "../../../../utils/file/pickFiles";
import {
  guessLanguage,
  MAX_FILE_SIZE,
  readLanguageFile,
} from "../../../../utils/ownLanguages/file";
import {
  deleteOwnLanguage,
  findFreeName,
  makeLanguageId,
  saveOwnLanguage,
  type OwnLanguage,
} from "../../../../utils/ownLanguages/store";
import {
  isUsable,
  listEntries,
  pickTexts,
} from "../../../../utils/ownLanguages/texts";
import { Hint, Row, SectionTitle, SmallButton } from "../../parts";
import AddLanguage, { type NewLanguage } from "./addLanguage";
import Editor from "./editor";
import { exportLanguage, sayProblem } from "./exportLanguage";
import NameTaken from "./nameTaken";

interface Props {
  list: OwnLanguage[];
  /** The language the app is in. */
  chosen: string;
  onChoose: (id: string) => void;
  onChanged: () => void;
}

type Window =
  | { name: "add"; imported?: Record<string, unknown>; guess?: string }
  | { name: "edit" | "delete"; language: OwnLanguage }
  | { name: "taken"; added: NewLanguage; old: OwnLanguage };

/** The user's own translations: adding, changing and passing them on. */
const OwnLanguages = ({ list, chosen, onChoose, onChanged }: Props) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Window | null>(null);
  const close = () => setOpen(null);
  const names = list.map(({ name }) => name);

  /** False when there is no room for it. */
  const save = (language: OwnLanguage): boolean => {
    try {
      saveOwnLanguage(language);
    } catch (error) {
      sayProblem(error);
      return false;
    }
    if (language.id === chosen) loadOwnLanguage(language);
    onChanged();
    return true;
  };

  const add = ({ language, name, texts }: NewLanguage, isImported: boolean) => {
    const added: OwnLanguage = {
      id: makeLanguageId(language),
      language,
      name: findFreeName(name, names),
      texts: pickTexts(texts, language),
    };
    if (!save(added)) return;
    if (isImported) sayImported(added);
    setOpen(isImported ? null : { name: "edit", language: added });
  };

  const sayImported = ({ texts }: OwnLanguage) =>
    toast.success(
      t("{{count}} texts imported", { count: Object.keys(texts).length })
    );

  /** Asks first when the name is there already. */
  const addImported = (added: NewLanguage) => {
    const old = list.find(({ name }) => name === added.name);
    if (old) setOpen({ name: "taken", added, old });
    else add(added, true);
  };

  const replace = (old: OwnLanguage, { language, texts }: NewLanguage) => {
    const isSame = old.language === language;
    const next: OwnLanguage = {
      ...old,
      // The id says which language it is.
      id: isSame ? old.id : makeLanguageId(language),
      language,
      texts: pickTexts(texts, language),
    };
    if (!save(next)) return;
    if (!isSame) {
      deleteOwnLanguage(old.id);
      onChanged();
      if (chosen === old.id) onChoose(next.id);
    }
    sayImported(next);
    close();
  };

  const importFile = async () => {
    const [picked] = await pickFiles(".json");
    if (!picked) return;
    const file =
      picked.size <= MAX_FILE_SIZE && readLanguageFile(await picked.text());
    if (!file) {
      toast.error(t("This isn't a translation of this app"));
      return;
    }
    const { head, texts } = file;
    if (head) addImported({ ...head, texts });
    else
      setOpen({
        name: "add",
        imported: texts,
        guess: guessLanguage(picked.name),
      });
  };

  const remove = ({ id }: OwnLanguage) => {
    try {
      deleteOwnLanguage(id);
      if (id === chosen) onChoose("en");
    } catch (error) {
      sayProblem(error);
    }
    onChanged();
    close();
  };

  return (
    <>
      <SectionTitle>{t("My translations")}</SectionTitle>
      <Hint>
        {t(
          "Translate the app into a language it doesn't have, or choose other words for one it has. A translation can be shared as a file."
        )}
      </Hint>
      {list.map((language) => (
        <LanguageRow
          key={language.id}
          language={language}
          onEdit={() => setOpen({ name: "edit", language })}
          onDelete={() => setOpen({ name: "delete", language })}
        />
      ))}
      <div className="setting-below-row setting-buttons">
        <SmallButton onClick={importFile}>{t("Import a language")}</SmallButton>
        <SmallButton onClick={() => setOpen({ name: "add" })}>
          {t("Add a language")}
        </SmallButton>
      </div>

      {open?.name === "add" && (
        <AddLanguage
          own={list}
          imported={open.imported}
          guess={open.guess}
          onClose={close}
          onAdd={(added) =>
            open.imported ? addImported(added) : add(added, false)
          }
        />
      )}
      {open?.name === "taken" && (
        <NameTaken
          name={open.old.name}
          onReplace={() => replace(open.old, open.added)}
          onKeepBoth={() => add(open.added, true)}
          onClose={close}
        />
      )}
      {open?.name === "edit" && (
        <Editor
          language={open.language}
          isChosen={open.language.id === chosen}
          onChoose={() => onChoose(open.language.id)}
          onSave={save}
          onClose={close}
        />
      )}
      {open?.name === "delete" && (
        <Question
          title="Delete translation"
          name={open.language.name}
          description="This translation will be deleted. Export it first if you want to keep it."
          onClose={close}
          onConfirm={() => remove(open.language)}
        />
      )}
    </>
  );
};

interface LanguageRowProps {
  language: OwnLanguage;
  onEdit: () => void;
  onDelete: () => void;
}

const LanguageRow = ({ language, onEdit, onDelete }: LanguageRowProps) => {
  const { t } = useTranslation();
  const { name, texts } = language;
  const entries = listEntries(language.language);
  const label = (action: string) => `${t(action)}: ${name}`;
  return (
    <Row
      title={<bdi>{name}</bdi>}
      hint={t("{{done}} of {{all}} texts translated", {
        done: entries.filter(({ key }) => isUsable(key, texts[key])).length,
        all: entries.length,
      })}
    >
      <div className="setting-buttons">
        <IconButton
          icon="edit"
          label={label("Edit translation")}
          onClick={onEdit}
        />
        <IconButton
          icon="download"
          label={label("Export translation")}
          onClick={() => exportLanguage(language)}
        />
        <IconButton
          icon="trash"
          label={label("Delete translation")}
          onClick={onDelete}
        />
      </div>
    </Row>
  );
};

export default OwnLanguages;
