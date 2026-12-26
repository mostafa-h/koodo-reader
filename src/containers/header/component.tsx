import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ImportLocal from "../../components/importLocal";
import SearchBox from "../../components/searchBox";
import Icon from "../../components/ui/icon";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import { autoSync, syncNow } from "../../utils/sync/appSync";
import { getSyncSettings, isSyncConfigured } from "../../utils/sync/syncConfig";
import { useLibraryStart } from "./useLibraryStart";
import "./header.css";

const SORT_MENU_WIDTH = 200;

const SortButton = () => {
  const { t } = useTranslation();
  const isSortDisplay = useAppStore((s) => s.manager.isSortDisplay);
  const handleSortDisplay = useAppStore((s) => s.handleSortDisplay);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // The menu is drawn by the page; it takes its place from here.
  const show = () => {
    const button = buttonRef.current!;
    const { left, bottom } = button.getBoundingClientRect();
    const shell = button.closest<HTMLElement>(".app-shell");
    const last = window.innerWidth - SORT_MENU_WIDTH - 8;
    shell?.style.setProperty("--sort-left", `${Math.min(left, last)}px`);
    shell?.style.setProperty("--sort-top", `${bottom}px`);
    handleSortDisplay(true);
  };

  useEffect(() => {
    if (!isSortDisplay) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        !buttonRef.current?.contains(target) &&
        !target.closest?.(".sort-dialog-container")
      )
        handleSortDisplay(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      handleSortDisplay(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [isSortDisplay, handleSortDisplay]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className="setting-icon-container"
      aria-label={t("Sort by")}
      aria-expanded={isSortDisplay}
      data-tooltip-id="my-tooltip"
      data-tooltip-content={isSortDisplay ? undefined : t("Sort by")}
      onClick={() => (isSortDisplay ? handleSortDisplay(false) : show())}
    >
      <Icon name="sort-down" className="header-sort-icon" />
    </button>
  );
};

/** Sync by the button, and quietly at start and after reading. */
const useSync = () => {
  const { t } = useTranslation();
  const [isSyncing, setIsSyncing] = useState(false);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleCloudSyncFunc = useAppStore((s) => s.handleCloudSyncFunc);

  const syncQuietly = async () => {
    const settings = getSyncSettings();
    if (!isSyncConfigured(settings) || !settings.autoSync) return;
    setIsSyncing(true);
    try {
      await autoSync();
    } finally {
      setIsSyncing(false);
    }
  };

  const sync = async () => {
    if (!isSyncConfigured()) {
      toast(t("Set up sync first"));
      handleSettingMode("sync");
      handleSetting(true);
      return;
    }
    setIsSyncing(true);
    try {
      const { downloaded, uploaded } = await syncNow();
      toast.success(
        `${t("Sync finished")} · ${t("Received")} ${downloaded} · ${t("Sent")} ${uploaded}`,
        { position: "bottom-center" }
      );
      if (downloaded) await handleFetchBooks();
    } catch (error) {
      console.error("Sync failed", error);
      toast.error(t(error instanceof Error ? error.message : String(error)), {
        position: "bottom-center",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    handleCloudSyncFunc(syncQuietly);
    const checkOtherTab = () => {
      if (
        document.visibilityState !== "visible" ||
        ConfigService.getReaderConfig("isFinishWebReading") !== "yes"
      )
        return;
      ConfigService.setReaderConfig("isFinishWebReading", "no");
      handleFetchBooks();
      syncQuietly();
    };
    document.addEventListener("visibilitychange", checkOtherTab);
    return () =>
      document.removeEventListener("visibilitychange", checkOtherTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { isSyncing, sync, syncQuietly };
};

interface Props {
  /** Whether files are dragged over the window. */
  handleDrag: (isDrag: boolean) => void;
}

const Header = ({ handleDrag }: Props) => {
  const { t } = useTranslation();
  const { isSyncing, sync, syncQuietly } = useSync();
  useLibraryStart(syncQuietly);
  return (
    <div className="header">
      <div className="header-search-container">
        <SearchBox />
      </div>
      <div className="setting-icon-parrent">
        <SortButton />
        <button
          type="button"
          className="setting-icon-container header-sync-button"
          aria-label={t("Sync")}
          data-tooltip-id="my-tooltip"
          data-tooltip-content={t("Sync")}
          disabled={isSyncing}
          onClick={sync}
        >
          <Icon
            name="sync"
            className={isSyncing ? "header-sync-turning" : undefined}
          />
        </button>
      </div>
      <ImportLocal handleDrag={handleDrag} />
    </div>
  );
};

export default Header;
