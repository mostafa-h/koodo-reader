import { useTranslation } from "react-i18next";
import "./viewMode.css";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { viewMode as viewModeList } from "../../constants/viewMode";
import { useAppStore } from "../../store/useAppStore";
import Icon, { IconName } from "../ui/icon";

const icons: Record<string, IconName> = {
  card: "grid",
  list: "list",
  cover: "list-detail",
};

/** Card / list / cover switch for the book lists. */
const ViewMode = () => {
  const viewMode = useAppStore((s) => s.manager.viewMode);
  const handleFetchViewMode = useAppStore((s) => s.handleFetchViewMode);
  const { t } = useTranslation();
  const handleChange = (mode: string) => {
    ConfigService.setReaderConfig("viewMode", mode);
    handleFetchViewMode();
  };
  return (
    <div className="book-list-view" role="group" aria-label={t("View mode")}>
      {viewModeList.map((item) => (
        <button
          type="button"
          className={
            "card-list-mode" + (viewMode === item.mode ? " is-active" : "")
          }
          onClick={() => handleChange(item.mode)}
          aria-pressed={viewMode === item.mode}
          aria-label={t(item.name)}
          data-tooltip-id="my-tooltip"
          data-tooltip-content={t(item.name)}
          key={item.mode}
        >
          <Icon name={icons[item.mode] || "grid"} size={18} />
        </button>
      ))}
    </div>
  );
};

export default ViewMode;
