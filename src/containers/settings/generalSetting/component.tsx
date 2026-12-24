import { useState } from "react";
import { useTranslation } from "react-i18next";
import { changeLanguage } from "../../../i18n";
import { ConfigService } from "../../../utils/core";
import { readSavedLanguage } from "../../../utils/language";
import { sayChanged, SelectRow, Switches } from "../parts";
import { generalSwitches } from "../switches";
import { LANGUAGES, SEARCH_ENGINES } from "./choices";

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
  const [engine, setEngine] = useChoice(
    "searchEngine",
    navigator.language === "zh-CN" ? "baidu" : "google"
  );
  const [shelf, setShelf] = useChoice("startupShelf", "");
  const shelves = Object.keys(ConfigService.getAllMapConfig("shelfList"));

  return (
    <>
      <Switches list={generalSwitches} />
      <SelectRow
        title={t("Language")}
        value={readSavedLanguage(language)}
        choices={LANGUAGES}
        onChange={(code) => {
          setLanguage(code);
          changeLanguage(code);
        }}
      />
      <SelectRow
        title={t("Default search engine")}
        value={engine}
        choices={SEARCH_ENGINES}
        onChange={setEngine}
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
