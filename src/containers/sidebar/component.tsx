import { useMemo, useState, type DragEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import logo from "../../assets/images/brand/ebuck-logo.svg?raw";
import mark from "../../assets/images/brand/ebuck-mark.svg?raw";
import Icon, { type IconName } from "../../components/ui/icon";
import IconButton from "../../components/ui/iconButton";
import { APP_NAME } from "../../constants/brand";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import { TABLET_QUERY, useMediaQuery } from "../../utils/hooks/useMediaQuery";
import {
  addBooksToFavorite,
  addBooksToShelf,
  isBookDragEvent,
  moveBooksToTrash,
  parseBookDragData,
} from "../../utils/reader/bookDrag";
import { countShelfBooks, getShelves, ShelfTitle } from "./shelves";
import "./sidebar.css";

const GROUPS: { title?: string; entries: [string, string, IconName][] }[] = [
  {
    entries: [
      ["dashboard", "Home", "home"],
      ["discover", "Discover", "compass"],
    ],
  },
  {
    title: "Library",
    entries: [
      ["home", "Books", "library"],
      ["wishlist", "Wishlist", "bookmark"],
      ["read", "Read", "check"],
      ["favorite", "Favorites", "heart"],
      ["trash", "Deleted Books", "trash"],
    ],
  },
  {
    title: "Journal",
    entries: [
      ["journal", "Overview", "journal"],
      ["note", "Notes", "note"],
      ["highlight", "Highlights", "highlighter"],
      ["stats", "Reading Stats", "chart"],
    ],
  },
];

interface EntryProps {
  id: string;
  label: string;
  icon: IconName;
  count?: number;
  isRail: boolean;
  isActive?: boolean;
  onClick: () => void;
  /** Takes books that are dropped on it. */
  onDropBooks?: (keys: string[]) => void;
}

const Entry = ({
  id,
  label,
  icon,
  count,
  isRail,
  isActive,
  onClick,
  onDropBooks,
}: EntryProps) => {
  const [isDropTarget, setIsDropTarget] = useState(false);
  const markDrop = (event: DragEvent) => {
    if (!isBookDragEvent(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDropTarget(true);
  };
  return (
    <button
      type="button"
      id={`sidebar-${id}`}
      className={
        "app-nav__item" +
        (isActive ? " is-active" : "") +
        (isDropTarget ? " is-drop-target" : "")
      }
      aria-current={isActive ? "page" : undefined}
      {...(isRail && {
        "aria-label": label,
        "data-tooltip-id": "my-tooltip",
        "data-tooltip-content": label,
        "data-tooltip-place": "right",
      })}
      onClick={onClick}
      {...(onDropBooks && {
        onDragEnter: markDrop,
        onDragOver: markDrop,
        onDragLeave: (event: DragEvent) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            setIsDropTarget(false);
        },
        onDrop: (event: DragEvent) => {
          setIsDropTarget(false);
          if (!isBookDragEvent(event)) return;
          event.preventDefault();
          event.stopPropagation();
          onDropBooks(parseBookDragData(event));
        },
      })}
    >
      <Icon name={icon} size={20} />
      {!isRail && <span className="app-nav__label">{label}</span>}
      {!isRail && count !== undefined && (
        <span className="app-nav__count">{count}</span>
      )}
    </button>
  );
};

const Sidebar = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const page = useLocation().pathname.split("/")[2];
  const mode = useAppStore((s) => s.sidebar.mode);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const books = useAppStore((s) => s.manager.books);
  const handleCollapse = useAppStore((s) => s.handleCollapse);
  const handleSetting = useAppStore((s) => s.handleSetting);
  // These dialogs change shelves and how they are shown.
  useAppStore((s) => s.backupPage.isOpenSortShelfDialog);
  useAppStore((s) => s.manager.isSettingOpen);
  const isTablet = useMediaQuery(TABLET_QUERY);
  const [areShelvesOpen, setAreShelvesOpen] = useState(true);
  const [, setShelfChanges] = useState(0);
  const library = useMemo(
    () => new Set((books || []).map((book) => book.key)),
    [books]
  );

  const isRail = isTablet || isCollapsed;
  const current = page && page !== "empty" ? page : mode;
  const hasCounts =
    ConfigService.getReaderConfig("isShowShelfBookCount") === "yes";

  const open = (target: string, shelf = "") => {
    const store = useAppStore.getState();
    store.handleSearch(false);
    store.handleSelectBook(false);
    store.handleSelectedBooks([]);
    store.handleShelf(shelf);
    store.handleMode(target);
    // The address doesn't name the shelf; Back finds it in the state.
    navigate(`/manager/${target}`, shelf ? { state: { shelf } } : undefined);
  };

  const dropOn = (target: string, shelf = "") => (keys: string[]) => {
    const isTrash = target === "trash";
    const count = isTrash
      ? moveBooksToTrash(keys)
      : shelf
        ? addBooksToShelf(keys, shelf)
        : addBooksToFavorite(keys);
    if (!count) {
      toast.error(
        t(isTrash ? "Duplicate book in trash bin" : "Duplicate book")
      );
      return;
    }
    toast.success(t(isTrash ? "Deletion successful" : "Addition successful"));
    useAppStore.getState().handleFetchBooks();
    open(target, shelf);
  };

  return (
    <nav
      className={"app-nav" + (isRail ? " is-narrow" : "")}
      aria-label={t("Main navigation")}
    >
      <div className="app-nav__top">
        <button
          type="button"
          className="app-nav__brand"
          aria-label={`${APP_NAME} – ${t("Home")}`}
          onClick={() => open("dashboard")}
          dangerouslySetInnerHTML={{ __html: isRail ? mark : logo }}
        />
        {!isTablet && (
          <IconButton
            icon="sidebar"
            label={t(isRail ? "Expand sidebar" : "Collapse sidebar")}
            onClick={() => {
              ConfigService.setReaderConfig(
                "isCollapsed",
                isCollapsed ? "no" : "yes"
              );
              handleCollapse(!isCollapsed);
            }}
          />
        )}
      </div>
      <div className="app-nav__scroll">
        {GROUPS.map(({ title, entries }) => (
          <div className="app-nav__group" key={title || "first"}>
            {title && !isRail && (
              <div className="app-nav__group-title">{t(title)}</div>
            )}
            <ul className="app-nav__list">
              {entries.map(([id, label, icon]) => (
                <li key={id}>
                  <Entry
                    id={id}
                    label={t(label)}
                    icon={icon}
                    isRail={isRail}
                    isActive={current === id}
                    onClick={() => open(id)}
                    onDropBooks={
                      id === "favorite" || id === "trash"
                        ? dropOn(id)
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!isRail && (
          <div className="app-nav__group">
            <ShelfTitle
              isOpen={areShelvesOpen}
              onToggle={() => setAreShelvesOpen(!areShelvesOpen)}
              onChange={() => setShelfChanges((count) => count + 1)}
            />
            {areShelvesOpen && (
              <ul className="app-nav__list">
                {getShelves().map((shelf) => (
                  <li key={shelf}>
                    <Entry
                      id={shelf}
                      label={shelf}
                      icon="shelf"
                      count={
                        hasCounts ? countShelfBooks(shelf, library) : undefined
                      }
                      isRail={false}
                      isActive={current === "shelf" && shelfTitle === shelf}
                      onClick={() => open("shelf", shelf)}
                      onDropBooks={dropOn("shelf", shelf)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="app-nav__bottom">
        <Entry
          id="settings"
          label={t("Setting")}
          icon="settings"
          isRail={isRail}
          onClick={() => handleSetting(true)}
        />
      </div>
    </nav>
  );
};

export default Sidebar;
