import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import React, { useCallback, useEffect, useRef, useState } from "react";
import "./sidebar.css";
import { ConfigService } from "../../utils/core";
import toast from "react-hot-toast";
import brandLogo from "../../assets/images/brand/ebuck-logo.svg?raw";
import brandMark from "../../assets/images/brand/ebuck-mark.svg?raw";
import { APP_NAME } from "../../constants/brand";
import {
  addBooksToFavorite,
  addBooksToShelf,
  isBookDragEvent,
  moveBooksToTrash,
  parseBookDragData,
} from "../../utils/reader/bookDrag";
import { useAppStore } from "../../store/useAppStore";
import Icon, { IconName } from "../../components/ui/icon";
import IconButton from "../../components/ui/iconButton";
import { TABLET_QUERY, useMediaQuery } from "../../utils/hooks/useMediaQuery";

export interface SidebarState {
  hoverMode: string;
  hoverShelfTitle: string;
  isCollpaseShelf: boolean;

  newShelfName: string;

  isCreateShelf: boolean;
  dropTargetShelf: string;
}

const Sidebar = () => {
  const books = useAppStore((s) => s.manager.books);
  const mode = useAppStore((s) => s.sidebar.mode);
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const isOpenSortShelfDialog = useAppStore(
    (s) => s.backupPage.isOpenSortShelfDialog
  );
  const handleMode = useAppStore((s) => s.handleMode);
  const handleSearch = useAppStore((s) => s.handleSearch);
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const handleCollapse = useAppStore((s) => s.handleCollapse);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleSortShelfDialog = useAppStore((s) => s.handleSortShelfDialog);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const isTablet = useMediaQuery(TABLET_QUERY);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [state, setState] = useState<SidebarState>(() => ({
    hoverMode: "",
    hoverShelfTitle: "",
    isCollpaseShelf: false,
    isCollapsed:
      ConfigService.getReaderConfig("isCollapsed") === "yes" || false,
    isCreateShelf: false,
    newShelfName: "",
    dropTargetShelf: "",
  }));
  const newShelfInput = useRef<HTMLInputElement>(null);
  const prevIsOpenSortShelfDialog = useRef(isOpenSortShelfDialog);

  const handleDocumentDragEnd = useCallback(() => {
    setState((prev) => ({ ...prev, dropTargetShelf: "" }));
  }, []);

  useEffect(() => {
    handleMode(
      document.URL.split("/").reverse()[0] === "empty"
        ? "home"
        : document.URL.split("/").reverse()[0]
    );
    document.addEventListener("dragend", handleDocumentDragEnd);
    return () => {
      document.removeEventListener("dragend", handleDocumentDragEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Focus the input when isCreateShelf changes from false to true
    if (state.isCreateShelf && newShelfInput.current) {
      newShelfInput.current.focus();
    }
  }, [state.isCreateShelf]);

  useEffect(() => {
    // check for isOpenSortShelfDialog update the component
    if (prevIsOpenSortShelfDialog.current !== isOpenSortShelfDialog) {
      prevIsOpenSortShelfDialog.current = isOpenSortShelfDialog;
      setState((prev) => ({
        ...prev,
        isCreateShelf: false,
        newShelfName: "",
      }));
    }
  }, [isOpenSortShelfDialog]);

  const handleSidebar = (mode: string) => {
    handleSelectBook(false);
    navigate(`/manager/${mode}`);
    handleMode(mode);
    handleShelf("");
    handleSearch(false);
    handleSortDisplay(false);
  };
  const handleCollapseSidebar = (isCollapsed: boolean) => {
    setState((prev) => ({ ...prev, isCollapsed }));
    handleCollapse(isCollapsed);
    ConfigService.setReaderConfig("isCollapsed", isCollapsed ? "yes" : "no");
  };
  const handleCreateShelf = () => {
    if (!state.newShelfName) {
      toast(t("Shelf Title is Empty"));
      setState((prev) => ({
        ...prev,
        isCreateShelf: false,
        newShelfName: "",
      }));
      return;
    }
    let shelfList = ConfigService.getAllMapConfig("shelfList");
    if (shelfList.hasOwnProperty(state.newShelfName)) {
      toast(t("Duplicate shelf"));
      return;
    }
    ConfigService.setListConfig(state.newShelfName, "sortedShelfList");

    ConfigService.setOneMapConfig(state.newShelfName, [], "shelfList");
    toast.success(t("Created successfully"));
    setState((prev) => ({
      ...prev,
      isCreateShelf: false,
      newShelfName: "",
    }));
  };
  const handleBookDrop = (shelfTitle: string, event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setState((prev) => ({ ...prev, dropTargetShelf: "" }));
    if (!isBookDragEvent(event)) return;

    const bookKeys = parseBookDragData(event);
    if (bookKeys.length === 0) return;

    const added = addBooksToShelf(bookKeys, shelfTitle);
    if (added === 0) {
      toast(t("Duplicate book"));
      return;
    }
    toast.success(t("Addition successful"));
    handleFetchBooks();
    handleShelf(shelfTitle);
    handleMode("shelf");
    navigate("/manager/shelf");
  };
  const handleFavoriteDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setState((prev) => ({ ...prev, dropTargetShelf: "" }));
    if (!isBookDragEvent(event)) return;

    const bookKeys = parseBookDragData(event);
    if (bookKeys.length === 0) return;

    const added = addBooksToFavorite(bookKeys);
    if (added === 0) {
      toast(t("Duplicate book"));
      return;
    }
    toast.success(t("Addition successful"));
    handleFetchBooks();
    handleShelf("");
    handleMode("favorite");
    navigate("/manager/favorite");
  };
  const handleTrashDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setState((prev) => ({ ...prev, dropTargetShelf: "" }));
    if (!isBookDragEvent(event)) return;

    const bookKeys = parseBookDragData(event);
    if (bookKeys.length === 0) return;

    const moved = moveBooksToTrash(bookKeys);
    if (moved === 0) {
      toast(t("Duplicate book in trash bin"));
      return;
    }
    toast.success(t("Deletion successful"));
    handleFetchBooks();
    handleShelf("");
    handleMode("trash");
    navigate("/manager/trash");
  };
  const getBookDragHandlers = (
    targetId: string,
    onDrop: (event: React.DragEvent) => void
  ) => ({
    onDragEnter: (event: React.DragEvent) => {
      if (isBookDragEvent(event)) {
        event.preventDefault();
        setState((prev) => ({ ...prev, dropTargetShelf: targetId }));
      }
    },
    onDragLeave: (event: React.DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        setState((prev) => ({ ...prev, dropTargetShelf: "" }));
      }
    },
    onDragOver: (event: React.DragEvent) => {
      if (isBookDragEvent(event)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    },
    onDrop,
  });
  const rail = isCollapsed || isTablet;

  // One navigation row. In the narrow rail only the icon shows, with a tooltip.
  const navButton = (opts: {
    id: string;
    icon: IconName;
    label: string;
    active?: boolean;
    onClick: () => void;
    dropHandlers?: ReturnType<typeof getBookDragHandlers>;
    count?: number;
  }) => (
    <li key={opts.id}>
      <button
        type="button"
        id={`sidebar-${opts.id}`}
        className={
          "app-nav__item" +
          (opts.active ? " is-active" : "") +
          (state.dropTargetShelf === opts.id ? " is-drop-target" : "")
        }
        aria-current={opts.active ? "page" : undefined}
        aria-label={rail ? opts.label : undefined}
        data-tooltip-id={rail ? "my-tooltip" : undefined}
        data-tooltip-content={rail ? opts.label : undefined}
        data-tooltip-place="right"
        onClick={opts.onClick}
        {...(opts.dropHandlers || {})}
      >
        <Icon name={opts.icon} size={20} />
        {!rail && <span className="app-nav__label">{opts.label}</span>}
        {!rail && opts.count !== undefined && (
          <span className="app-nav__count">{opts.count}</span>
        )}
      </button>
    </li>
  );

  const renderShelves = () => {
    let sortedShelfList =
      ConfigService.getAllListConfig("sortedShelfList") || [];
    let shelfList = ConfigService.getAllMapConfig("shelfList");
    let shelfTitleList = Object.keys(shelfList);
    let isShowShelfBookCount =
      ConfigService.getReaderConfig("isShowShelfBookCount") === "yes";
    // Only count books that are still in the library (not trashed or deleted).
    const libraryBookKeys = books
      ? new Set(books.map((book) => book.key))
      : null;
    return Array.from(new Set([...sortedShelfList, ...shelfTitleList])).map(
      (item) => {
        const shelfBooks = Array.isArray(shelfList[item]) ? shelfList[item] : [];
        const shelfBookCount = libraryBookKeys
          ? shelfBooks.filter((key: string) => libraryBookKeys.has(key)).length
          : shelfBooks.length;
        return navButton({
          id: item,
          icon: "shelf",
          label: t(item),
          active: mode === "shelf" && shelfTitle === item,
          count: isShowShelfBookCount ? shelfBookCount : undefined,
          onClick: () => {
            handleShelf(item);
            handleMode("shelf");
            navigate("/manager/shelf");
          },
          dropHandlers: getBookDragHandlers(item, (event) => {
            handleBookDrop(item, event);
          }),
        });
      }
    );
  };

  return (
    <nav
      className={"app-nav" + (rail ? " is-rail" : "")}
      aria-label={t("Main navigation")}
    >
      <div className="app-nav__top">
        <button
          type="button"
          className="app-nav__brand"
          onClick={() => handleSidebar("dashboard")}
          aria-label={APP_NAME + " – " + t("Home")}
        >
          <span
            className={rail ? "app-nav__mark" : "app-nav__logo"}
            aria-hidden="true"
            // Our own static artwork (fill="currentColor"), inlined so it
            // follows the text colour in light and dark mode.
            dangerouslySetInnerHTML={{ __html: rail ? brandMark : brandLogo }}
          />
        </button>
        {!isTablet && (
          <IconButton
            icon="sidebar"
            size="sm"
            label={isCollapsed ? t("Expand sidebar") : t("Collapse sidebar")}
            onClick={() => {
              handleCollapseSidebar(!isCollapsed);
            }}
          />
        )}
      </div>

      <div className="app-nav__scroll">
        <ul className="app-nav__list">
          {navButton({
            id: "dashboard",
            icon: "home",
            label: t("Home"),
            active: mode === "dashboard",
            onClick: () => handleSidebar("dashboard"),
          })}
          {navButton({
            id: "discover",
            icon: "compass",
            label: t("Discover"),
            active: mode === "discover",
            onClick: () => handleSidebar("discover"),
          })}
        </ul>

        <div className="app-nav__group">
          {!rail && <div className="app-nav__group-title">{t("Library")}</div>}
          <ul className="app-nav__list">
            {navButton({
              id: "home",
              icon: "library",
              label: t("Books"),
              active: mode === "home",
              onClick: () => handleSidebar("home"),
            })}
            {navButton({
              id: "wishlist",
              icon: "bookmark",
              label: t("Wishlist"),
              active: mode === "wishlist",
              onClick: () => handleSidebar("wishlist"),
            })}
            {navButton({
              id: "read",
              icon: "check",
              label: t("Read"),
              active: mode === "read",
              onClick: () => handleSidebar("read"),
            })}
            {navButton({
              id: "favorite",
              icon: "heart",
              label: t("Favorites"),
              active: mode === "favorite",
              onClick: () => handleSidebar("favorite"),
              dropHandlers: getBookDragHandlers("favorite", handleFavoriteDrop),
            })}
            {navButton({
              id: "trash",
              icon: "trash",
              label: t("Deleted Books"),
              active: mode === "trash",
              onClick: () => handleSidebar("trash"),
              dropHandlers: getBookDragHandlers("trash", handleTrashDrop),
            })}
          </ul>
        </div>

        <div className="app-nav__group">
          {!rail && <div className="app-nav__group-title">{t("Journal")}</div>}
          <ul className="app-nav__list">
            {navButton({
              id: "journal",
              icon: "journal",
              label: t("Overview"),
              active: mode === "journal",
              onClick: () => handleSidebar("journal"),
            })}
            {navButton({
              id: "note",
              icon: "note",
              label: t("Notes"),
              active: mode === "note",
              onClick: () => handleSidebar("note"),
            })}
            {navButton({
              id: "highlight",
              icon: "highlighter",
              label: t("Highlights"),
              active: mode === "highlight",
              onClick: () => handleSidebar("highlight"),
            })}
            {navButton({
              id: "stats",
              icon: "chart",
              label: t("Reading Stats"),
              active: mode === "stats",
              onClick: () => handleSidebar("stats"),
            })}
          </ul>
        </div>

        {!rail && (
          <div className="app-nav__group">
            <div className="app-nav__group-title">
              <button
                type="button"
                className="app-nav__group-toggle"
                aria-expanded={!state.isCollpaseShelf}
                onClick={() => {
                  setState((prev) => ({
                    ...prev,
                    isCollpaseShelf: !prev.isCollpaseShelf,
                  }));
                }}
              >
                {t("Shelf")}
                <Icon
                  name={state.isCollpaseShelf ? "chevron-right" : "chevron-down"}
                  size={14}
                />
              </button>
              <span className="app-nav__group-actions">
                <IconButton
                  icon="plus"
                  size="sm"
                  label={t("New shelf")}
                  onClick={() => {
                    setState((prev) => ({ ...prev, isCreateShelf: true }));
                  }}
                />
                <IconButton
                  icon="edit"
                  size="sm"
                  label={t("Manage shelf")}
                  onClick={() => {
                    handleSortShelfDialog(true);
                  }}
                />
              </span>
            </div>
            {state.isCreateShelf && (
              <div className="app-nav__new-shelf">
                <input
                  ref={newShelfInput}
                  type="text"
                  name="newShelf"
                  id="sidebar-new-shelf"
                  aria-label={t("New shelf")}
                  placeholder={t("New shelf")}
                  onChange={(event) => {
                    // Remove characters that are not allowed in shelf names
                    const sanitizedValue = event.target.value.replace(
                      /[\[\]{}",:\/\\|<>*?]/g,
                      ""
                    );
                    setState((prev) => ({
                      ...prev,
                      newShelfName: sanitizedValue,
                    }));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleCreateShelf();
                    } else if (event.key === "Escape") {
                      setState((prev) => ({
                        ...prev,
                        isCreateShelf: false,
                        newShelfName: "",
                      }));
                    }
                  }}
                />
                <IconButton
                  icon="check"
                  size="sm"
                  label={t("Confirm")}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleCreateShelf();
                  }}
                />
              </div>
            )}
            {!state.isCollpaseShelf && (
              <ul className="app-nav__list">{renderShelves()}</ul>
            )}
          </div>
        )}
      </div>

      <div className="app-nav__bottom">
        <ul className="app-nav__list">
          {navButton({
            id: "settings",
            icon: "settings",
            label: t("Setting"),
            onClick: () => handleSetting(true),
          })}
        </ul>
      </div>
    </nav>
  );
};

export default Sidebar;
