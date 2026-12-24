import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import Icon, { type IconName } from "../ui/icon";
import "./viewMode.css";

const VIEWS: { mode: string; label: string; icon: IconName }[] = [
  { mode: "card", label: "Card", icon: "grid" },
  { mode: "list", label: "List", icon: "list" },
  { mode: "cover", label: "Cover", icon: "list-detail" },
];

/** The buttons that choose how the library is shown. */
const ViewMode = () => {
  const { t } = useTranslation();
  const viewMode = useAppStore((s) => s.manager.viewMode);
  const handleFetchViewMode = useAppStore((s) => s.handleFetchViewMode);
  return (
    <div className="book-list-view" role="group" aria-label={t("View mode")}>
      {VIEWS.map(({ mode, label, icon }) => (
        <button
          key={mode}
          type="button"
          className={
            "card-list-mode" + (viewMode === mode ? " is-active" : "")
          }
          aria-pressed={viewMode === mode}
          aria-label={t(label)}
          title={t(label)}
          onClick={() => {
            ConfigService.setReaderConfig("viewMode", mode);
            handleFetchViewMode();
          }}
        >
          <Icon name={icon} size={18} />
        </button>
      ))}
    </div>
  );
};

export default ViewMode;

const DEFAULT_SCALE = 1;

/** The size of the covers in the card view, and what changes it. */
export const useCardScale = () => {
  const [scale, setScale] = useState(
    () =>
      parseFloat(ConfigService.getReaderConfig("cardScale")) || DEFAULT_SCALE
  );
  return {
    scale,
    setScale: (value: string) => {
      setScale(parseFloat(value) || DEFAULT_SCALE);
      ConfigService.setReaderConfig("cardScale", value);
    },
  };
};

export const ScaleSlider = ({
  scale,
  setScale,
}: ReturnType<typeof useCardScale>) => {
  const { t } = useTranslation();
  return (
    <input
      type="range"
      className="book-card-scale-slider"
      aria-label={t("Cover size")}
      min="0.6"
      max="2"
      step="0.05"
      value={scale}
      onChange={(event) => setScale(event.target.value)}
    />
  );
};
