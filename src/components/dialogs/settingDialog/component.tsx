import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { useDialogKeys } from "../../../utils/hooks/useDialogKeys";
import { PHONE_QUERY, useMediaQuery } from "../../../utils/hooks/useMediaQuery";
import { Icon, IconButton } from "../../ui";
import { findSection, GROUPS } from "./sections";
import "./settingDialog.css";

const HEADING = "setting-dialog-heading";

/** The settings: a list of pages and the one that is open. */
const SettingDialog = () => {
  const { t } = useTranslation();
  const settingMode = useAppStore((s) => s.manager.settingMode);
  const handleSettingMode = useAppStore((s) => s.handleSettingMode);
  const handleSetting = useAppStore((s) => s.handleSetting);
  const isNarrow = useMediaQuery(PHONE_QUERY);
  const windowRef = useRef<HTMLDivElement>(null);
  // Phones show the list or a page. Who asked for a page gets it at once.
  const [isPageOpen, setIsPageOpen] = useState(settingMode !== "general");
  const { mode, label, Page } = findSection(settingMode);
  const hasList = !isNarrow || !isPageOpen;
  const hasPage = !isNarrow || isPageOpen;

  const close = () => {
    // Fields are stored when they are left.
    (document.activeElement as HTMLElement | null)?.blur();
    handleSetting(false);
    handleSettingMode("general");
  };
  useDialogKeys(windowRef, close);

  useEffect(() => {
    const store = useAppStore.getState();
    store.handleFetchAssistants();
    store.handleFetchDataSourceList();
    store.handleFetchDefaultSyncOption();
  }, []);

  // The button that was pressed is gone when the other half shows.
  useEffect(() => {
    if (document.activeElement === document.body) windowRef.current?.focus();
  }, [hasList, hasPage]);

  const closeButton = (
    <IconButton icon="close" label={t("Close")} onClick={close} />
  );

  return (
    <div
      ref={windowRef}
      className={"setting-dialog-container" + (isNarrow ? " is-narrow" : "")}
      role="dialog"
      aria-modal="true"
      aria-labelledby={HEADING}
      tabIndex={-1}
    >
      {hasList && (
        <nav className="setting-dialog-sidebar" aria-label={t("Setting")}>
          <div className="setting-dialog-list-head">
            <h2
              className="setting-dialog-list-title"
              id={hasPage ? undefined : HEADING}
            >
              {t("Setting")}
            </h2>
            {isNarrow && closeButton}
          </div>
          {GROUPS.map(({ title, sections }) => (
            <div key={title} className="setting-dialog-group">
              <h3 className="setting-dialog-group-title">{t(title)}</h3>
              {sections.map((section) => {
                const isOpen = hasPage && section.mode === mode;
                return (
                  <button
                    key={section.mode}
                    type="button"
                    className={
                      "setting-dialog-sidebar-item" + (isOpen ? " active" : "")
                    }
                    aria-current={isOpen ? "page" : undefined}
                    onClick={() => {
                      handleSettingMode(section.mode);
                      setIsPageOpen(true);
                    }}
                  >
                    <Icon name={section.icon} size={18} />
                    <span>{t(section.label)}</span>
                    {isNarrow && <Icon name="chevron-right" size={16} />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      )}
      {hasPage && (
        <section className="setting-dialog-page">
          <header className="setting-dialog-head">
            {isNarrow && (
              <IconButton
                icon="chevron-left"
                label={t("Back")}
                onClick={() => setIsPageOpen(false)}
              />
            )}
            <h2 id={HEADING} className="setting-dialog-main-title">
              {t(label)}
            </h2>
            {closeButton}
          </header>
          {/* A new one for each page, which starts at its top. */}
          <div
            key={mode}
            className={`setting-dialog-info setting-section--${mode}`}
          >
            <Page />
          </div>
        </section>
      )}
    </div>
  );
};

export default SettingDialog;
