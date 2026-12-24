import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { readModels } from "../../../containers/settings/aiSetting/models";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";

const PICKED = "aiAssistanceModel";
const ADD = "add";

/** Which AI model answers from now on. */
const ModelSelect = ({ onAdd }: { onAdd: () => void }) => {
  const { t } = useTranslation();
  const models = useMemo(readModels, []);
  const [picked, setPicked] = useState(
    () => ConfigService.getReaderConfig(PICKED) || ""
  );

  const choose = (key: string) => {
    // The choice stays as it was.
    if (key === ADD) return onAdd();
    ConfigService.setReaderConfig(PICKED, key);
    setPicked(key);
    useAppStore.getState().handleFetchAssistants();
  };

  return (
    <select
      className="ask-ai__model"
      aria-label={t("AI assistance model")}
      title={t("AI assistance model")}
      value={picked}
      onChange={(event) => choose(event.target.value)}
    >
      {models.map(({ key, displayName }) => (
        <option key={key} value={key}>
          {displayName}
        </option>
      ))}
      <option value={ADD}>{t("Add new model")}</option>
    </select>
  );
};

export default ModelSelect;
