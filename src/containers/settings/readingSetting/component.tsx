import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import { ConfigService } from "../../../utils/core";
import { readingSettingList } from "../../../constants/settingList";
import SwitchRow from "../../../components/readerSettings/switchRow";
import { useAppStore } from "../../../store/useAppStore";

const ReadingSetting = () => {
  const handleSetting = useAppStore((s) => s.handleSetting);
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const { t } = useTranslation();
  const [state, setState] = useState<Record<string, boolean>>({
    isTouch: ConfigService.getReaderConfig("isTouch") === "yes",
    isPreventTrigger:
      ConfigService.getReaderConfig("isPreventTrigger") === "yes",
    isOpenBook: ConfigService.getReaderConfig("isOpenBook") === "yes",
    isDisablePopup: ConfigService.getReaderConfig("isDisablePopup") === "yes",
    isManualScroll: ConfigService.getReaderConfig("isManualScroll") === "yes",
    isDisableAutoScroll:
      ConfigService.getReaderConfig("isDisableAutoScroll") === "yes",
    isOverwriteText:
      ConfigService.getReaderConfig("isOverwriteText") === "yes",
    isOverwriteLink:
      ConfigService.getReaderConfig("isOverwriteLink") === "yes",
    isOverwriteBackground:
      ConfigService.getReaderConfig("isOverwriteBackground") === "yes",
  });

  const handleRest = (_bool: boolean) => {
    toast.success(t("Change successful"));
  };

  const handleToggleSetting = (stateName: string) => {
    setState((prev) => ({ ...prev, [stateName]: !prev[stateName] }));
    ConfigService.setReaderConfig(stateName, state[stateName] ? "no" : "yes");
    handleRest(state[stateName]);
  };

  const renderSwitchOption = (optionList: any[]) => {
    return optionList.map((item) => {
      return (
        <div key={item.propName}>
          <SwitchRow
            variant="setting"
            title={<Trans>{item.title}</Trans>}
            isEnabled={state[item.propName]}
            onClick={() => handleToggleSetting(item.propName)}
          />
          <p className="setting-option-subtitle">
            <Trans>{item.desc}</Trans>
          </p>
        </div>
      );
    });
  };

  return (
    <>{renderSwitchOption(readingSettingList)}</>
  );
};

export default ReadingSetting;
