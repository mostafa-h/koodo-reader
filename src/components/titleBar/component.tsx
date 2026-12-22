/**
 * The window's title bar, drawn by the page where the native frame is off
 * (src-tauri/src/window.rs). It has no background of its own: each page runs
 * up behind it and leaves --titlebar-h free at the top.
 */
import React, { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import brandMark from "../../assets/images/brand/ebuck-mark.svg?raw";
import { APP_NAME } from "../../constants/brand";
import { useAppStore } from "../../store/useAppStore";
import {
  hasCustomTitleBar,
  useDragRegion,
  useWindowState,
} from "../../utils/desktop/appWindow";
import WindowControls from "./windowControls";
import "./titleBar.css";

/** The sidebar's names for the library pages. */
const PAGE_TITLES: Record<string, string> = {
  discover: "Discover",
  home: "Books",
  wishlist: "Wishlist",
  read: "Read",
  favorite: "Favorites",
  trash: "Deleted Books",
  journal: "Overview",
  note: "Notes",
  highlight: "Highlights",
};

const usePageTitle = (): string => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const bookName = useAppStore((s) => s.book.currentBook?.name);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const [, section, page] = pathname.split("/");
  if (section === "read") return bookName || APP_NAME;
  if (section === "stats") return t("Reading Stats");
  if (page === "shelf") return shelfTitle ? t(shelfTitle) : APP_NAME;
  return PAGE_TITLES[page] ? t(PAGE_TITLES[page]) : APP_NAME;
};

interface Props {
  /** Buttons or menus shown before the window controls. */
  actions?: React.ReactNode;
}

const Bar: React.FC<Props> = ({ actions }) => {
  const title = usePageTitle();
  const { isMaximized, isFocused, isFullscreen } = useWindowState();
  const dragRegion = useDragRegion();

  // Pages make room for the bar only while it shows.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-titlebar", !isFullscreen);
    return () => root.removeAttribute("data-titlebar");
  }, [isFullscreen]);

  if (isFullscreen) return null;
  return (
    <header
      className={"title-bar" + (isFocused ? "" : " is-inactive")}
      {...dragRegion}
    >
      <div className="title-bar__caption">
        <span
          className="title-bar__mark"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: brandMark }}
        />
        <span className="title-bar__title">{title}</span>
      </div>
      {actions && <div className="title-bar__actions">{actions}</div>}
      <WindowControls isMaximized={isMaximized} />
    </header>
  );
};

const TitleBar: React.FC<Props> = (props) =>
  hasCustomTitleBar() ? <Bar {...props} /> : null;

export default TitleBar;
