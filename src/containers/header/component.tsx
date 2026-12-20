import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import "./header.css";
import SearchBox from "../../components/searchBox";
import ImportLocal from "../../components/importLocal";
import { ConfigService, CollectionUtil } from "../../utils/core";
import { generateSnapshot } from "../../utils/file/backup";
import { isElectron } from "react-device-detect";
import { upgradeConfig, upgradeStorage } from "../../utils/file/common";
import toast from "react-hot-toast";
import DatabaseService from "../../utils/storage/databaseService";
import BookUtil from "../../utils/file/bookUtil";
import {
  confirmBrowserStorageWarningAsync,
  scanFolderForNewBooks,
  AUTO_IMPORT_FOLDERS_KEY,
} from "../../utils/common";
import { LocalFileManager } from "../../utils/file/localFile";
import { useAppStore } from "../../store/useAppStore";
import { autoSync, syncNow } from "../../utils/sync/appSync";
import { isSyncConfigured, getSyncSettings } from "../../utils/sync/syncConfig";
import { syncKOReaderProgress } from "../../utils/sync/koreader";
import TokenService from "../../utils/storage/tokenService";
import { getBookPartialMd5 } from "../../utils/common";

export interface HeaderProps {
  handleDrag: (isDrag: boolean) => void;
}

const collectionUtil = new CollectionUtil(ConfigService);
declare var window: any;

const Header = (props: HeaderProps) => {
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const currentBook = useAppStore((s) => s.book.currentBook);
  const isSortDisplay = useAppStore((s) => s.manager.isSortDisplay);
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const handleLocalFileDialog = useAppStore((s) => s.handleLocalFileDialog);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleCloudSyncFunc = useAppStore((s) => s.handleCloudSyncFunc);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleCollectionDetailDialog = useAppStore(
    (s) => s.handleCollectionDetailDialog
  );
  const handleCurrentCollectionKey = useAppStore(
    (s) => s.handleCurrentCollectionKey
  );
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isSync, setIsSync] = useState(false);
  const hasRunAutoImportRef = useRef<boolean>(false);
  const readingFinishedHandlerRef = useRef<((config?: any) => void) | null>(
    null
  );

  const isKOReaderSyncOn = () =>
    ConfigService.getReaderConfig("isEnableKoReaderSync") === "yes";

  /** Reading progress with a KOReader sync server (set up in Data settings). */
  const handleKOReaderSync = async (quiet = false) => {
    if (!isKOReaderSyncOn()) return;
    if (!quiet) {
      toast.loading(t("Start syncing") + " (KOReader)", {
        id: "koreader-sync",
        position: "bottom-center",
      });
    }
    try {
      const summary = await syncKOReaderProgress({
        books: (await DatabaseService.getAllRecords("books")) || [],
        documentId: getBookPartialMd5,
        deviceId: (await TokenService.getFingerprint()) || "koodo-reader",
      });
      if (summary.pulledBooks > 0 || summary.pushedBooks > 0) {
        handleFetchBooks();
      }
      if (!quiet) {
        toast.success(t("Synchronisation successful") + " (KOReader)", {
          id: "koreader-sync",
          position: "bottom-center",
        });
      }
    } catch (error) {
      console.error(error);
      if (!quiet) {
        toast.error(
          t("Sync failed") +
            " (KOReader): " +
            (error instanceof Error ? t(error.message) : String(error)),
          { id: "koreader-sync", position: "bottom-center", duration: 6000 }
        );
      }
    }
  };

  /** Background sync with the spinning icon; errors stay quiet. */
  const runAutoSync = async () => {
    const settings = getSyncSettings();
    const isWebdavAuto = isSyncConfigured(settings) && settings.autoSync;
    if (!isWebdavAuto && !isKOReaderSyncOn()) return;
    setIsSync(true);
    try {
      if (isWebdavAuto) await autoSync();
      await handleKOReaderSync(true);
    } finally {
      setIsSync(false);
    }
  };

  const handleSyncClick = async () => {
    if (!isSyncConfigured() && isKOReaderSyncOn()) {
      setIsSync(true);
      await handleKOReaderSync();
      setIsSync(false);
      return;
    }
    if (!isSyncConfigured()) {
      toast(t("Set up sync first"));
      handleSetting(true);
      handleSettingMode("sync");
      return;
    }
    setIsSync(true);
    try {
      const result = await syncNow();
      toast.success(
        t("Sync finished") +
          (result.downloaded ? ` · ${t("Received")} ${result.downloaded}` : "") +
          (result.uploaded ? ` · ${t("Sent")} ${result.uploaded}` : ""),
        // Not at the top, where it would cover this button.
        { position: "bottom-center" }
      );
    } catch (error) {
      toast.error(error instanceof Error ? t(error.message) : String(error), {
        position: "bottom-center",
      });
    } finally {
      setIsSync(false);
    }
    await handleKOReaderSync();
  };

  const autoScanFoldersOnStart = async () => {
    if (!isElectron || hasRunAutoImportRef.current) return;
    hasRunAutoImportRef.current = true;
    try {
      const folders =
        ConfigService.getAllListConfig(AUTO_IMPORT_FOLDERS_KEY) || [];
      if (folders.length === 0) return;
      if (!useAppStore.getState().book.importBookFunc) {
        console.error("Auto import: no import function available");
        return;
      }
      for (const folderPath of folders) {
        await scanFolderForNewBooks(
          folderPath,
          useAppStore.getState().book.importBookFunc
        );
      }
    } catch (error) {
      console.error("Auto import folder scan error:", error);
    }
  };

  const handleOpenLastReadBook = async () => {
    let hasExternalFile = false;
    //open book when app start
    if (isElectron) {
      hasExternalFile = await window.electronAPI.invoke(
        "has-external-open-request"
      );
    }
    if (
      ConfigService.getReaderConfig("isOpenBook") === "yes" &&
      !currentBook.key &&
      !hasExternalFile
    ) {
      let lastReadBookKey = ConfigService.getAllListConfig("recentBooks")[0];
      if (lastReadBookKey) {
        let collectionKey = collectionUtil.isCollection(lastReadBookKey)
          ? lastReadBookKey
          : collectionUtil.getActiveCollectionByBook(lastReadBookKey)?.key;
        if (collectionKey) {
          let collection = collectionUtil.getCollection(collectionKey);
          if (collection) {
            handleReadingBook(collectionUtil.getCollectionAsBook(collection));
            handleCurrentCollectionKey(collectionKey);
            handleCollectionDetailDialog(true);
            return;
          }
        }
        let fullBook = await DatabaseService.getRecord(
          lastReadBookKey,
          "books"
        );
        if (fullBook) {
          handleReadingBook(fullBook);
          BookUtil.redirectBook(fullBook);
        }
      }
    }
  };

  const handleFinishUpgrade = () => {
    handleFetchBooks();
    setTimeout(() => {
      if (useAppStore.getState().sidebar.mode === "home") {
        navigate("/manager/home");
      }
    }, 2000);
  };

  useEffect(() => {
    let visibilityHandler: (() => Promise<void>) | null = null;
    const registeredIpcHandlers: [string, (...args: any[]) => any][] = [];

    const init = async () => {
      if (isElectron) {
        try {
          await generateSnapshot();
        } catch (error) {
          console.error("Failed to generate snapshot:", error);
        }
      }
      if (isElectron) {
        const fs = window.electronAPI.fs;
        const path = window.electronAPI.path;
        const ipcRenderer = window.electronAPI;
        const dirPath = ipcRenderer.sendSync("user-data", "ping");
        if (!fs.existsSync(dirPath)) {
          fs.mkdirSync(path.join(dirPath, "data", "book"), { recursive: true });
        }

        if (
          ConfigService.getReaderConfig("storageLocation") &&
          !ConfigService.getItem("storageLocation")
        ) {
          ConfigService.setItem(
            "storageLocation",
            ConfigService.getReaderConfig("storageLocation")
          );
        }

        //Check for data update
        //upgrade data from old version
        let res1 = await upgradeStorage(handleFinishUpgrade);
        let res2 = await upgradeConfig();
        if (!res1 || !res2) {
          console.error("upgrade failed");
        }

        const readingFinishedHandler = async () => {
          await runAutoSync();
        };
        const openBookFromLinkHandler = async (config: any) => {
          const book = await DatabaseService.getRecord(config.bookKey, "books");
          if (book) {
            BookUtil.redirectBook(book);
          }
        };
        const openNoteFromLinkHandler = async (config: any) => {
          const note = await DatabaseService.getRecord(config.noteKey, "notes");
          if (!note) return;
          const book = await DatabaseService.getRecord(note.bookKey, "books");
          if (!book) return;
          let bookLocation: any = {};
          try {
            bookLocation = JSON.parse(note.cfi) || {};
          } catch (error) {
            bookLocation.cfi = note.cfi;
            bookLocation.chapterTitle = note.chapter;
          }
          if (bookLocation.fingerprint) {
            bookLocation.chapterDocIndex = bookLocation.page - 1 + "";
            bookLocation.chapterHref = "title" + (bookLocation.page - 1);
          }
          ConfigService.setObjectConfig(
            note.bookKey,
            bookLocation,
            "recordLocation"
          );
          BookUtil.redirectBook(book);
        };
        readingFinishedHandlerRef.current = readingFinishedHandler;
        registeredIpcHandlers.push(
          ["reading-finished", readingFinishedHandler],
          ["open-book-from-link", openBookFromLinkHandler],
          ["open-note-from-link", openNoteFromLinkHandler]
        );
        for (const [channel, handler] of registeredIpcHandlers) {
          ipcRenderer.on(channel, handler);
        }
      } else {
        await upgradeConfig();
        const status = await LocalFileManager.getPermissionStatus();
        if (
          !ConfigService.getItem("isUseLocal") &&
          LocalFileManager.isSupported()
        ) {
          handleLocalFileDialog(true);
        } else if (
          ConfigService.getItem("isUseLocal") === "yes" &&
          !status.directoryName
        ) {
          handleLocalFileDialog(true);
        } else if (
          ConfigService.getItem("isUseLocal") === "yes" &&
          (status.needsReauthorization || !status.hasAccess)
        ) {
          handleLocalFileDialog(true);
        } else if (!LocalFileManager.isSupported()) {
          await confirmBrowserStorageWarningAsync();
        }
      }
      // Other parts of the app (e.g. importing books) ask for a sync here.
      handleCloudSyncFunc(async () => {
        await runAutoSync();
      });
      // The web reader opens in its own tab; sync when the user comes back.
      visibilityHandler = async () => {
        if (
          document.visibilityState === "visible" &&
          !isElectron &&
          ConfigService.getReaderConfig("isFinishWebReading") === "yes"
        ) {
          ConfigService.setReaderConfig("isFinishWebReading", "no");
          await runAutoSync();
        }
      };
      document.addEventListener("visibilitychange", visibilityHandler);
      await runAutoSync();
      await handleOpenLastReadBook();
      await autoScanFoldersOnStart();
    };
    init();

    return () => {
      if (isElectron && readingFinishedHandlerRef.current) {
        const ipcRenderer = window.electronAPI;
        for (const [channel, handler] of registeredIpcHandlers) {
          ipcRenderer.removeListener(channel, handler);
        }
        readingFinishedHandlerRef.current = null;
      }
      if (visibilityHandler) {
        document.removeEventListener("visibilitychange", visibilityHandler);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="header" style={isCollapsed ? { marginLeft: "40px" } : {}}>
      <div
        className="header-search-container"
        style={isCollapsed ? { width: "369px" } : {}}
      >
        <SearchBox />
      </div>
      <div
        className="setting-icon-parrent"
        style={isCollapsed ? { marginLeft: "430px" } : {}}
      >
        <div
          className="setting-icon-container"
          onClick={() => {
            handleSortDisplay(!isSortDisplay);
          }}
          onMouseLeave={() => {
            handleSortDisplay(false);
          }}
          style={{ top: "18px" }}
        >
          <span
            data-tooltip-id="my-tooltip"
            data-tooltip-content={t("Sort by")}
            data-tooltip-place="left"
          >
            <span className="icon-sort-desc header-sort-icon"></span>
          </span>
        </div>
        {/* Settings opens from the sidebar and the phone bottom bar. */}
        <button
          type="button"
          className="setting-icon-container header-sync-button"
          onClick={handleSyncClick}
          disabled={isSync}
          aria-label={t("Sync")}
          style={{ marginTop: "2px" }}
        >
          <span
            data-tooltip-id="my-tooltip"
            data-tooltip-content={t("Sync")}
            data-tooltip-place="left"
          >
            <span
              className={"icon-sync setting-icon" + (isSync ? " icon-rotate" : "")}
              style={{ fontSize: "25px" }}
            ></span>
          </span>
        </button>
      </div>

      <ImportLocal
        {...({
          handleDrag: props.handleDrag,
        } as any)}
      />
    </div>
  );
};

export default Header;
