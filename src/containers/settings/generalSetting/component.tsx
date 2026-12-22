import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Trans } from "react-i18next";
import { changeLanguage as changeI18nLanguage } from "../../../i18n";
import {
  generalSettingList,
  langList,
  searchList,
} from "../../../constants/settingList";

import toast from "react-hot-toast";
import { ConfigService } from "../../../utils/core";
import SwitchRow from "../../../components/readerSettings/switchRow";
import { isTauri } from "../../../utils/opds/httpFetch";
import {
  ASK_BEFORE_LINKS,
  shouldAskBeforeLinks,
} from "../../../utils/desktop/externalLinks";

const GeneralSetting = () => {
  const { t } = useTranslation();
  const [state, setState] = useState<Record<string, any>>({
    isDisableTrashBin:
      ConfigService.getReaderConfig("isDisableTrashBin") === "yes",
    isDeleteShelfBook:
      ConfigService.getReaderConfig("isDeleteShelfBook") === "yes",
    isHideShelfBook:
      ConfigService.getReaderConfig("isHideShelfBook") === "yes",
    isDisableAI: ConfigService.getReaderConfig("isDisableAI") === "yes",
    isUseOriginalName:
      ConfigService.getReaderConfig("isUseOriginalName") === "yes",
    isExportOriginalName:
      ConfigService.getReaderConfig("isExportOriginalName") === "yes",
    startupShelf: ConfigService.getReaderConfig("startupShelf") || "",
    [ASK_BEFORE_LINKS]: shouldAskBeforeLinks(),
  });
  const [searchEngine, setSearchEngine] = useState(
    ConfigService.getReaderConfig("searchEngine") ||
      (navigator.language === "zh-CN" ? "baidu" : "google")
  );

  const handleRest = (_bool: boolean) => {
    toast.success(t("Change successful"));
  };
  const changeLanguage = (lng: string) => {
    changeI18nLanguage(lng);
    ConfigService.setReaderConfig("lang", lng);
  };
  const changeSearch = (nextSearchEngine: string) => {
    ConfigService.setReaderConfig("searchEngine", nextSearchEngine);
    setSearchEngine(nextSearchEngine);
  };
  const handleSetting = (stateName: string) => {
    setState((prev) => ({ ...prev, [stateName]: !prev[stateName] }));
    ConfigService.setReaderConfig(
      stateName,
      state[stateName] ? "no" : "yes"
    );
    handleRest(state[stateName]);
  };

  const renderSwitchOption = (optionList: any[]) => {
    return optionList.map((item) => {
      return (
        <div
          style={
            item.isTauri && !isTauri() ? { display: "none" } : {}
          }
          key={item.propName}
        >
          <SwitchRow
            variant="setting"
            title={<Trans>{item.title}</Trans>}
            isEnabled={state[item.propName]}
            onClick={() => handleSetting(item.propName)}
          />
          <p className="setting-option-subtitle">
            <Trans>{item.desc}</Trans>
          </p>
        </div>
      );
    });
  };
  return (
      <>
        {renderSwitchOption(generalSettingList)}

        <div className="setting-dialog-new-title">
          <Trans>Language</Trans>
          <select
            name=""
            className="lang-setting-dropdown"
            value={ConfigService.getReaderConfig("lang") || "en"}
            onChange={(event) => {
              changeLanguage(event.target.value);
            }}
          >
            {langList.map((item) => (
              <option
                value={item.value}
                key={item.value}
                className="lang-setting-option"
              >
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Default search engine</Trans>
          <select
            name=""
            className="lang-setting-dropdown"
            value={searchEngine}
            onChange={(event) => {
              changeSearch(event.target.value);
            }}
          >
            {searchList.map((item) => (
              <option
                value={item.value}
                key={item.value}
                className="lang-setting-option"
              >
                {t(item.label)}
              </option>
            ))}
          </select>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Auto switch to shelf on startup</Trans>
          <select
            name=""
            className="lang-setting-dropdown"
            value={state.startupShelf || ""}
            onChange={(event) => {
              const value = event.target.value;
              ConfigService.setReaderConfig("startupShelf", value);
              setState((prev) => ({ ...prev, startupShelf: value }));
              toast.success(t("Change successful"));
            }}
          >
            <option
              value=""
              className="lang-setting-option"
            >
              {t("Disabled")}
            </option>
            {Object.keys(ConfigService.getAllMapConfig("shelfList") || {}).map(
              (shelfName) => (
                <option
                  value={shelfName}
                  key={shelfName}
                  className="lang-setting-option"
                >
                  {shelfName}
                </option>
              )
            )}
          </select>
        </div>
      </>
  );
};

export default GeneralSetting;
