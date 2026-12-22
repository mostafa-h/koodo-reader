import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import "./header.css";
import SearchBox from "../../components/searchBox";
import ImportLocal from "../../components/importLocal";
import { ConfigService, CollectionUtil } from "../../utils/core";
import { upgradeConfig } from "../../utils/file/common";
import toast from "react-hot-toast";
import DatabaseService from "../../utils/storage/databaseService";
import BookUtil from "../../utils/file/bookUtil";
import {
  confirmBrowserStorageWarningAsync,
} from "../../utils/common";
import { LocalFileManager } from "../../utils/file/localFile";
import { useAppStore } from "../../store/useAppStore";
import { autoSync, syncNow } from "../../utils/sync/appSync";
import { isSyncConfigured, getSyncSettings } from "../../utils/sync/syncConfig";

export interface HeaderProps {
  handleDrag: (isDrag: boolean) => void;
}

const collectionUtil = new CollectionUtil(ConfigService);
declare var window: any;

let triedLastReadBook = false;

const Header = (props: HeaderProps) => {
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const currentBook = useAppStore((s) => s.book.currentBook);
  const isSortDisplay = useAppStore((s) => s.manager.isSortDisplay);
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const handleLocalFileDialog = useAppStore((s) => s.handleLocalFileDialog);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const handleCloudSyncFunc = useAppStore((s) => s.handleCloudSyncFunc);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleCollectionDetailDialog = useAppStore(
    (s) => s.handleCollectionDetailDialog
  );
  const handleCurrentCollectionKey = useAppStore(
    (s) => s.handleCurrentCollectionKey
  );
  const { t } = useTranslation();
  const [isSync, setIsSync] = useState(false);

  /** Background sync with the spinning icon; errors stay quiet. */
  const runAutoSync = async () => {
    const settings = getSyncSettings();
    if (!isSyncConfigured(settings) || !settings.autoSync) return;
    setIsSync(true);
    try {
      await autoSync();
    } finally {
      setIsSync(false);
    }
  };

  const handleSyncClick = async () => {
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
  };

  const handleOpenLastReadBook = async () => {
    // Once per start: the library mounts again after the reader when both
    // share one window.
    if (triedLastReadBook) return;
    triedLastReadBook = true;
    let hasExternalFile = false;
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

  useEffect(() => {
    let visibilityHandler: (() => Promise<void>) | null = null;

    const init = async () => {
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
      // Other parts of the app (e.g. importing books) ask for a sync here.
      handleCloudSyncFunc(async () => {
        await runAutoSync();
      });
      // The web reader opens in its own tab; sync when the user comes back.
      visibilityHandler = async () => {
        if (
          document.visibilityState === "visible" &&
          ConfigService.getReaderConfig("isFinishWebReading") === "yes"
        ) {
          ConfigService.setReaderConfig("isFinishWebReading", "no");
          await runAutoSync();
        }
      };
      document.addEventListener("visibilitychange", visibilityHandler);
      await runAutoSync();
      await handleOpenLastReadBook();
    };
    init();

    return () => {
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
