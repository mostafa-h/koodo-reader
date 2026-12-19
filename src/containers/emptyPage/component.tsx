import "./emptyPage.css";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { emptyList } from "../../constants/emptyList";
import { useAppStore } from "../../store/useAppStore";
import Icon, { IconName } from "../../components/ui/icon";
import Button from "../../components/ui/button";

const icons: Record<string, IconName> = {
  home: "library",
  favorite: "heart",
  bookmark: "bookmark",
  note: "note",
  highlight: "highlighter",
  shelf: "shelf",
  trash: "trash",
};

/** Shown when the current list (library, favorites, shelf, notes...) is empty. */
const EmptyPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const mode = useAppStore((s) => s.sidebar.mode);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const item = emptyList.find((i) => i.mode === mode) || emptyList[0];
  const showLibraryLink = ["favorite", "shelf", "trash"].includes(item.mode);

  return (
    <div className="empty-page-container tw:flex tw:items-center tw:justify-center tw:p-6">
      <div className="tw:flex tw:flex-col tw:items-center tw:text-center tw:max-w-[420px] tw:-mt-16">
        <span className="tw:flex tw:items-center tw:justify-center tw:size-16 tw:rounded-pill tw:bg-surface-2 tw:text-accent">
          <Icon name={icons[item.mode] || "library"} size={28} />
        </span>
        <h1 className="tw:mt-5 tw:mb-0 tw:font-display tw:font-normal tw:text-xl tw:text-strong">
          {t(item.main)}
        </h1>
        <p className="tw:mt-2 tw:mb-0 tw:text-md tw:leading-normal tw:text-muted">
          {t(item.sub)}
        </p>
        {showLibraryLink && (
          <Button
            variant="secondary"
            icon="library"
            className="tw:mt-6"
            onClick={() => {
              handleShelf("");
              handleMode("home");
              navigate("/manager/home");
            }}
          >
            {t("Go to library")}
          </Button>
        )}
      </div>
    </div>
  );
};

export default EmptyPage;
