import { useState } from "react";
import { useTranslation } from "react-i18next";
import { changeLanguage } from "../../../i18n";
import { ConfigService } from "../../../utils/core";
import { readSavedLanguage } from "../../../utils/language";
import { getOwnLanguages } from "../../../utils/ownLanguages/store";
import { sayChanged, SelectRow, Switches } from "../parts";
import { generalSwitches } from "../switches";
import { LANGUAGES } from "./choices";
import OwnLanguages from "./ownLanguages";

/** A reader setting that is chosen from a list. */
const useChoice = (name: string, fallback: string) => {
  const [value, setValue] = useState<string>(
    () => ConfigService.getReaderConfig(name) || fallback
  );
  const choose = (next: string) => {
    setValue(next);
    ConfigService.setReaderConfig(name, next);
  };
  return [value, choose] as const;
};

const GeneralSetting = () => {
  const { t } = useTranslation();
  const [language, setLanguage] = useChoice("lang", "en");
  const [shelf, setShelf] = useChoice("startupShelf", "");
  const [own, setOwn] = useState(getOwnLanguages);
  const languages = [
    ...LANGUAGES,
    ...own.map(({ id, name }) => ({ value: id, label: name })),
  ];
  // English is shown for one that is gone, until another one is chosen.
  const saved = readSavedLanguage(language);
  const shown = languages.some(({ value }) => value === saved) ? saved : "en";
  const chooseLanguage = (code: string) => {
    setLanguage(code);
    changeLanguage(code);
  };
  const shelves = Object.keys(ConfigService.getAllMapConfig("shelfList"));

  return (
    <>
      <Switches list={generalSwitches} />
      <SelectRow
        title={t("Language")}
        value={shown}
        choices={languages}
        onChange={chooseLanguage}
      />
      <OwnLanguages
        list={own}
        chosen={saved}
        onChoose={chooseLanguage}
        onChanged={() => setOwn(getOwnLanguages())}
      />
      <SelectRow
        title={t("Auto switch to shelf on startup")}
        value={shelves.includes(shelf) ? shelf : ""}
        choices={[
          { value: "", label: t("Disabled") },
          ...shelves.map((name) => ({ value: name, label: name })),
        ]}
        onChange={(name) => {
          setShelf(name);
          sayChanged();
        }}
      />
    </>
  );
};

export default GeneralSetting;
