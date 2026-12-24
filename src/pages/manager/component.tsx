// First, so that the parts can change what the frame says about them.
import "./appShell.css";
import "./manager.css";
import { useEffect } from "react";
import { Toaster } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes } from "react-router-dom";
import { Tooltip } from "react-tooltip";
import PopupNote from "../../components/popups/popupNote";
import { SideColumn } from "../../components/sideColumn";
import BottomNav from "../../containers/bottomNav";
import Discover from "../../containers/discover";
import EmptyPage from "../../containers/emptyPage";
import Header from "../../containers/header";
import Home from "../../containers/home";
import Journal from "../../containers/journal";
import BookList from "../../containers/lists/bookList";
import DeletedBookList from "../../containers/lists/deletedBookList";
import NoteList from "../../containers/lists/noteList";
import { ReadBooks, Wishlist } from "../../containers/readingList";
import ReadingOverview from "../../containers/readingOverview";
import Sidebar from "../../containers/sidebar";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import {
  SIDE_COLUMN_QUERY,
  TABLET_QUERY,
  useMediaQuery,
} from "../../utils/hooks/useMediaQuery";
import Stats from "../stats";
import Dialogs from "./dialogs";
import { useFileDrop } from "./useFileDrop";
import { usePage, useStartupShelf } from "./usePage";

const PAGES: [string, React.ComponentType<any>][] = [
  ["dashboard", Home],
  ["discover", Discover],
  ["home", BookList],
  ["shelf", BookList],
  ["favorite", BookList],
  ["wishlist", Wishlist],
  ["read", ReadBooks],
  ["trash", DeletedBookList],
  ["journal", Journal],
  ["note", NoteList],
  ["highlight", NoteList],
  ["stats", Stats],
  ["empty", EmptyPage],
];

/** Reads what the pages show, once. */
const useLibraryData = () => {
  useEffect(() => {
    const store = useAppStore.getState();
    store.handleReadingState(false);
    store.handleFetchBookSortCode();
    store.handleFetchNoteSortCode();
    store.handleFetchViewMode();
    store.handleFetchBooks();
    store.handleFetchNotes();
    store.handleFetchBookmarks();
    store.handleFetchAssistants();
  }, []);
};

/** False while there are books that aren't loaded yet. */
const useIsLoaded = (): boolean => {
  const books = useAppStore((s) => s.manager.books);
  useEffect(() => {
    if (!books) return;
    const total = String(books.length);
    if (String(ConfigService.getReaderConfig("totalBooks")) !== total)
      ConfigService.setReaderConfig("totalBooks", total);
  }, [books]);
  return !!books || !Number(ConfigService.getReaderConfig("totalBooks"));
};

/** Escape ends the selection, unless something above it is open. */
const useEscape = () => {
  const isSelecting = useAppStore((s) => s.manager.isSelectBook);
  useEffect(() => {
    if (!isSelecting) return;
    const handleKey = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        document.querySelector(
          ".vex, [role=dialog], [role=alertdialog], [role=menu], .action-dialog-container, .sort-dialog-container"
        )
      )
        return;
      const { handleSelectBook, handleSelectedBooks } = useAppStore.getState();
      handleSelectBook(false);
      handleSelectedBooks([]);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isSelecting]);
};

const closeAll = () => {
  const store = useAppStore.getState();
  store.handleSetting(false);
  store.handleSettingMode("general");
  store.handleImportDialog(false);
  store.handleEditDialog(false);
  store.handleDeleteDialog(false);
  store.handleAddDialog(false);
  store.handleDetailDialog(false);
  store.handleLoadingDialog(false);
  store.handleSortShelfDialog(false);
  store.handleSortDisplay(false);
};

/** The frame around every page of the library. */
const Manager = () => {
  const { t } = useTranslation();
  const page = usePage();
  const isLoaded = useIsLoaded();
  const [isDragging, setIsDragging] = useFileDrop();
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const isSettingOpen = useAppStore((s) => s.manager.isSettingOpen);
  const isImportOpen = useAppStore((s) => s.backupPage.isOpenImportDialog);
  const isShowPopupNote = useAppStore((s) => s.manager.isShowPopupNote);
  const isTablet = useMediaQuery(TABLET_QUERY);
  const hasSideColumn = useMediaQuery(SIDE_COLUMN_QUERY);
  useLibraryData();
  useStartupShelf();
  useEscape();

  return (
    <div
      className={
        "manager app-shell" + (isCollapsed || isTablet ? " is-rail" : "")
      }
    >
      <Tooltip id="my-tooltip" style={{ zIndex: 25 }} />
      {isShowPopupNote && (
        <div
          className="popup-box-container"
          style={{ marginLeft: 0, height: "360px" }}
        >
          <PopupNote isDockedRight={false} chapterDocIndex={0} chapter="" />
        </div>
      )}
      <Sidebar />
      <Toaster
        containerStyle={{ top: "calc(16px + var(--titlebar-h, 0px))" }}
        toastOptions={{ style: { overflowWrap: "anywhere" } }}
      />
      <Header handleDrag={setIsDragging} />
      <Dialogs />
      {(isSettingOpen || isImportOpen || isDragging) && (
        <div
          className="drag-background"
          onClick={() => {
            setIsDragging(false);
            closeAll();
          }}
        >
          {isDragging && (
            <p className="drag-background__text">{t("Drop your books here")}</p>
          )}
        </div>
      )}
      <main className="app-shell__main">
        {isLoaded && (
          <Routes>
            {PAGES.map(([path, Page]) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route
              path="*"
              element={<Navigate to="/manager/dashboard" replace />}
            />
          </Routes>
        )}
      </main>
      {hasSideColumn && (
        <SideColumn>{page !== "journal" && <ReadingOverview />}</SideColumn>
      )}
      <BottomNav />
    </div>
  );
};

export default Manager;
