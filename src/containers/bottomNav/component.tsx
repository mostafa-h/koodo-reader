import React from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import Icon, { IconName } from "../../components/ui/icon";
import { useAppStore } from "../../store/useAppStore";
import "./bottomNav.css";

// Phone navigation (under 768px). The left sidebar is hidden at that width.
const BottomNav: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const mode = useAppStore((s) => s.sidebar.mode);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleSearch = useAppStore((s) => s.handleSearch);
  const handleOPDSDialog = useAppStore((s) => s.handleOPDSDialog);
  const handleSetting = useAppStore((s) => s.handleSetting);

  const go = (target: string) => {
    handleSelectBook(false);
    handleShelf("");
    handleSearch(false);
    handleMode(target);
    navigate(`/manager/${target}`);
  };

  const inLibrary = ["home", "favorite", "trash", "shelf"].includes(mode);
  const inJournal = ["journal", "note", "highlight"].includes(mode);

  const items: {
    id: string;
    icon: IconName;
    label: string;
    active?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: "dashboard",
      icon: "home",
      label: t("Home"),
      active: mode === "dashboard",
      onClick: () => go("dashboard"),
    },
    {
      id: "library",
      icon: "library",
      label: t("Library"),
      active: inLibrary && location.pathname.startsWith("/manager"),
      onClick: () => go("home"),
    },
    {
      id: "journal",
      icon: "journal",
      label: t("Journal"),
      active: inJournal,
      onClick: () => go("journal"),
    },
    {
      id: "discover",
      icon: "compass",
      label: t("Discover"),
      onClick: () => handleOPDSDialog(true),
    },
    {
      id: "settings",
      icon: "settings",
      label: t("Setting"),
      onClick: () => handleSetting(true),
    },
  ];

  return (
    <nav className="bottom-nav" aria-label={t("Main navigation")}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={"bottom-nav__item" + (item.active ? " is-active" : "")}
          aria-current={item.active ? "page" : undefined}
          onClick={item.onClick}
        >
          <Icon name={item.icon} size={22} />
          <span className="bottom-nav__label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
};

export default BottomNav;
