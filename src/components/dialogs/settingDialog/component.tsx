import { useEffect, useRef, useState } from "react";
import "./settingDialog.css";
import { useAppStore } from "../../../store/useAppStore";
import { Trans, useTranslation } from "react-i18next";
import GeneralSetting from "../../../containers/settings/generalSetting";
import SyncSetting from "../../../containers/settings/syncSetting";
import AccountSetting from "../../../containers/settings/accountSetting";
import PluginSetting from "../../../containers/settings/pluginSetting";
import ReadingSetting from "../../../containers/settings/readingSetting";
import AppearanceSetting from "../../../containers/settings/appearanceSetting";
import AboutSetting from "../../../containers/settings/aboutSetting";
import DataSetting from "../../../containers/settings/dataSetting";
import AISetting from "../../../containers/settings/aiSetting";
import BackgroundSetting from "../../../containers/settings/backgroundSetting";
import FontSetting from "../../../containers/settings/fontSetting";
import ChapterSetting from "../../../containers/settings/chapterSetting";
import TextSetting from "../../../containers/settings/textSetting";
import DictSetting from "../../../containers/settings/dictSetting";
import MoreSetting from "../../../containers/settings/moreSetting";
import ShortcutSetting from "../../../containers/settings/shortcutSetting";
import { Icon, IconButton } from "../../ui";
import { isElectron } from "react-device-detect";

interface SettingSection {
  mode: string;
  /** Legacy icon-font class; it has an icon for every section. */
  icon: string;
  label: string;
  render: () => React.ReactNode;
  electronOnly?: boolean;
}

const PREFERENCES: SettingSection[] = [
  { mode: "account", icon: "icon-user", label: "Account", render: () => <AccountSetting /> },
  { mode: "general", icon: "icon-setting", label: "General", render: () => <GeneralSetting /> },
  { mode: "reading", icon: "icon-bookshelf-line", label: "Reading", render: () => <ReadingSetting /> },
  { mode: "appearance", icon: "icon-highlight-line", label: "Appearance", render: () => <AppearanceSetting /> },
  { mode: "shortcut", icon: "icon-keyboard", label: "Shortcuts", render: () => <ShortcutSetting /> },
  { mode: "data", icon: "icon-archive", label: "Data", render: () => <DataSetting /> },
  { mode: "sync", icon: "icon-sync", label: "Sync and backup", render: () => <SyncSetting /> },
  { mode: "more", icon: "icon-more", label: "More settings", render: () => <MoreSetting /> },
  { mode: "about", icon: "icon-detail", label: "About", render: () => <AboutSetting /> },
];

const TOOLS: SettingSection[] = [
  { mode: "plugins", icon: "icon-internet", label: "Plugins", render: () => <PluginSetting /> },
  { mode: "ai", icon: "icon-idea-line", label: "AI service", render: () => <AISetting /> },
  { mode: "background", icon: "icon-image", label: "Background", render: () => <BackgroundSetting /> },
  { mode: "font", icon: "icon-font", label: "Font management", render: () => <FontSetting /> },
  { mode: "chapter", icon: "icon-convert-text", label: "TXT parser", render: () => <ChapterSetting /> },
  { mode: "text", icon: "icon-edit-line", label: "Text rules", render: () => <TextSetting /> },
  { mode: "dict", icon: "icon-address-book", label: "Local dictionary", render: () => <DictSetting />, electronOnly: true },
];

const ALL_SECTIONS = [...PREFERENCES, ...TOOLS];
const NARROW_QUERY = "(max-width: 767px)";

const useIsNarrow = () => {
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia(NARROW_QUERY).matches
  );
  useEffect(() => {
    const query = window.matchMedia(NARROW_QUERY);
    const onChange = () => setIsNarrow(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return isNarrow;
};

const SettingDialog = () => {
  const { t } = useTranslation();
  const settingMode = useAppStore((s) => s.manager.settingMode);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const handleFetchPlugins = useAppStore((s) => s.handleFetchPlugins);
  const handleFetchDataSourceList = useAppStore(
    (s) => s.handleFetchDataSourceList
  );
  const handleFetchDefaultSyncOption = useAppStore(
    (s) => s.handleFetchDefaultSyncOption
  );
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const contentRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const isNarrow = useIsNarrow();
  // On phones the dialog lists the sections first, then shows one section.
  const [isShowingSection, setIsShowingSection] = useState(false);

  useEffect(() => {
    handleFetchPlugins();
    handleFetchDataSourceList();
    handleFetchDefaultSyncOption();
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => previousFocus?.focus?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
  }, [settingMode, isShowingSection]);

  const close = () => {
    handleSetting(false);
    handleSettingMode("general");
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Prompts and confirmations opened from a section close first.
      if (document.querySelector(".vex")) return;
      event.preventDefault();
      close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current =
    ALL_SECTIONS.find((section) => section.mode === settingMode) ||
    ALL_SECTIONS.find((section) => section.mode === "plugins")!;
  const showList = !isNarrow || !isShowingSection;
  const showMain = !isNarrow || isShowingSection;

  const renderNavItem = (section: SettingSection) => {
    if (section.electronOnly && !isElectron) return null;
    const isActive = !isNarrow && current.mode === section.mode;
    return (
      <li key={section.mode}>
        <button
          type="button"
          className={"setting-dialog-sidebar-item" + (isActive ? " active" : "")}
          aria-current={isActive ? "page" : undefined}
          onClick={() => {
            handleSettingMode(section.mode);
            setIsShowingSection(true);
          }}
        >
          <span
            className={"setting-dialog-sidebar-icon " + section.icon}
            aria-hidden="true"
          ></span>
          <span className="setting-dialog-sidebar-label">
            <Trans>{section.label}</Trans>
          </span>
          {isNarrow && <Icon name="chevron-right" size={18} />}
        </button>
      </li>
    );
  };

  return (
    <div
      className={"setting-dialog-container" + (isNarrow ? " is-narrow" : "")}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setting-dialog-heading"
      tabIndex={-1}
      ref={dialogRef}
    >
      {showList && (
        <nav className="setting-dialog-sidebar" aria-label={t("Setting")}>
          <div className="setting-dialog-sidebar-head">
            <h2
              className="setting-dialog-sidebar-title"
              id={showMain ? undefined : "setting-dialog-heading"}
            >
              <Trans>Setting</Trans>
            </h2>
            {isNarrow && (
              <IconButton icon="close" label={t("Close")} onClick={close} />
            )}
          </div>
          <p className="setting-dialog-sidebar-group-label" id="setting-group-preferences">
            <Trans>Preferences</Trans>
          </p>
          <ul
            className="setting-dialog-sidebar-group"
            aria-labelledby="setting-group-preferences"
          >
            {PREFERENCES.map(renderNavItem)}
          </ul>
          <p className="setting-dialog-sidebar-group-label" id="setting-group-tools">
            <Trans>Content and tools</Trans>
          </p>
          <ul
            className="setting-dialog-sidebar-group"
            aria-labelledby="setting-group-tools"
          >
            {TOOLS.map(renderNavItem)}
          </ul>
        </nav>
      )}

      {showMain && (
        <section className="setting-dialog-main">
          <header className="setting-dialog-main-header">
            {isNarrow && (
              <IconButton
                icon="chevron-left"
                label={t("Back")}
                onClick={() => setIsShowingSection(false)}
              />
            )}
            <h2 className="setting-dialog-main-title" id="setting-dialog-heading">
              <Trans>{current.label}</Trans>
            </h2>
            <IconButton
              icon="close"
              label={t("Close")}
              className="setting-dialog-close"
              onClick={close}
            />
          </header>

          <div
            className={"setting-dialog-info setting-section--" + current.mode}
            ref={contentRef}
          >
            {current.render()}
          </div>
        </section>
      )}
    </div>
  );
};

export default SettingDialog;
