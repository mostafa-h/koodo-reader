import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { Trans } from "react-i18next";
import {
  clearAllData,
  getStorageLocation,
  reloadManager,
} from "../../../utils/storage/libraryData";
import { vexOpenAsync, vexPromptAsync } from "../../../utils/ui/dialogs";

import toast from "react-hot-toast";
import { LocalFileManager } from "../../../utils/file/localFile";
import { ConfigService } from "../../../utils/core";
import SwitchRow from "../../../components/readerSettings/switchRow";
import {
  exportBooks,
  exportDictionaryHistory,
  exportHighlights,
  exportNotes,
} from "../../../utils/file/export";
import { importNotesData } from "../../../utils/file/import";
import DatabaseService from "../../../utils/storage/databaseService";
import {
  dataSettingList,
  noteSyncSettingList,
  wordSyncSettingList,
} from "../../../constants/settingList";
import { useAppStore } from "../../../store/useAppStore";

export interface SettingInfoState {
  storageLocation: string;
  exportNotesFormat: string;
  exportHighlightsFormat: string;
  exportWordsFormat: string;
  isEnableNotionSync: boolean;
  isEnableYuqueSync: boolean;
  isEnableReadwiseSync: boolean;
  isEnableEudicSync: boolean;
  isEnableAnkiSync: boolean;

  isEnableSiYuanSync: boolean;
  [key: string]: any;
}

declare var window: any;
const DataSetting = () => {
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [state, setStateObj] = useState<SettingInfoState>(() => ({
    storageLocation: getStorageLocation() || "",
    exportNotesFormat: "",
    exportHighlightsFormat: "",
    exportWordsFormat: "",
    isEnableNotionSync:
      ConfigService.getReaderConfig("isEnableNotionSync") === "yes",
    isEnableYuqueSync:
      ConfigService.getReaderConfig("isEnableYuqueSync") === "yes",
    isEnableReadwiseSync:
      ConfigService.getReaderConfig("isEnableReadwiseSync") === "yes",
    isEnableEudicSync:
      ConfigService.getReaderConfig("isEnableEudicSync") === "yes",
    isEnableAnkiSync:
      ConfigService.getReaderConfig("isEnableAnkiSync") === "yes",
    isEnableSiYuanSync:
      ConfigService.getReaderConfig("isEnableSiYuanSync") === "yes",
  }));
  const stateRef = useRef<SettingInfoState>(state);
  const setState = (
    patch:
      | Partial<SettingInfoState>
      | ((prev: SettingInfoState) => Partial<SettingInfoState>)
  ) => {
    const prev = stateRef.current;
    const partial =
      typeof patch === "function"
        ? (patch as (prev: SettingInfoState) => Partial<SettingInfoState>)(prev)
        : patch;
    const next = { ...prev, ...partial };
    stateRef.current = next;
    setStateObj(next);
  };

  useEffect(() => {
    const init = async () => {
      const status = await LocalFileManager.getPermissionStatus();
      setState({
        storageLocation: status.directoryName || "",
      });
    };
    init();
  }, []);
  const handleSetting = (stateName: string) => {
    const currentValue = stateRef.current[stateName];
    setState({ [stateName]: !currentValue } as any);
    ConfigService.setReaderConfig(stateName, currentValue ? "no" : "yes");
    toast.success(t("Change successful"));
  };

  const handleDataSetting = async (item: any) => {
    handleSetting(item.propName);
  };

  const handleNoteSyncSetting = async (item: any) => {
    const currentlyEnabled = stateRef.current[item.propName];

    if (!currentlyEnabled && item.requiresAuth) {
      // Enabling: prompt for auth credentials
      const existingConfig = ConfigService.getObjectConfig(
        item.authConfigKey,
        "thirdpartyToken",
        {}
      );
      let savedValues: Record<string, any> = {};
      if (existingConfig && Object.keys(existingConfig).length > 0) {
        savedValues = existingConfig;
      }
      // Build defaultValues record: key -> saved value or placeholder
      const defaultValues: Record<string, any> = {};
      const labelsMap: Record<string, string> = {};
      for (const field of item.authFields as Array<{
        key: string;
        label: string;
        placeholder: string;
      }>) {
        defaultValues[field.key] =
          savedValues[field.key] ?? "[" + t(field.placeholder) + "]";
        labelsMap[field.key] = t(field.label);
      }

      const result = await vexOpenAsync(
        defaultValues,
        "",
        labelsMap
      );

      if (!result) {
        // User cancelled
        return;
      }

      // Validate that all fields are filled
      const allFilled = Object.values(result).every(
        (v) => v && String(v).trim().length > 0
      );
      if (!allFilled) {
        toast.error(t("Please fill in all fields"));
        return;
      }

      // Save auth config
      ConfigService.setObjectConfig(
        item.authConfigKey,
        result,
        "thirdpartyToken"
      );

      // Enable the setting
      setState({ [item.propName]: true } as any);
      ConfigService.setReaderConfig(item.propName, "yes");
      toast.success(t("Change successful"));
    } else {
      // Disabling: just toggle off
      setState({ [item.propName]: false } as any);
      ConfigService.setReaderConfig(item.propName, "no");
      toast.success(t("Change successful"));
    }
  };

  const renderNoteSyncOptions = () => {
    return noteSyncSettingList.map((item) => {
      return (
        <div key={item.propName}>
          <SwitchRow
            variant="setting"
            title={<Trans>{item.title}</Trans>}
            isEnabled={stateRef.current[item.propName]}
            onClick={() => {
              handleNoteSyncSetting(item);
            }}
          />
          <p className="setting-option-subtitle">
            <Trans>{item.desc}</Trans>
          </p>

        </div>
      );
    });
  };

  const renderWordSyncOptions = () => {
    return wordSyncSettingList.map((item) => {
      return (
        <div key={item.propName}>
          <SwitchRow
            variant="setting"
            title={<Trans>{item.title}</Trans>}
            isEnabled={stateRef.current[item.propName]}
            onClick={() => {
              handleNoteSyncSetting(item);
            }}
          />
          <p className="setting-option-subtitle">
            <Trans>{item.desc}</Trans>
          </p>
        </div>
      );
    });
  };

  const renderSwitchOption = (optionList: any[]) => {
    return optionList.map((item) => {
      return (
        <div key={item.propName}>
          <SwitchRow
            variant="setting"
            title={<Trans>{item.title}</Trans>}
            isEnabled={stateRef.current[item.propName]}
            onClick={() => {
              handleDataSetting(item);
            }}
          />
          <p className="setting-option-subtitle">
            <Trans>{item.desc}</Trans>
          </p>
        </div>
      );
    });
  };

  const handleSwitchLibrary = async () => {
    try {
      const directoryHandle = await LocalFileManager.requestDirectoryAccess();

      if (directoryHandle) {
        // 成功获取权限
        ConfigService.setItem("isUseLocal", "yes");
        setState({
          storageLocation: directoryHandle.name,
        });
        toast.success(t("Local folder access granted successfully"));
        handleFetchBooks();
        setTimeout(() => {
          navigate("/manager/home");
        }, 2000);
      } else {
        toast.success(t("Failed to get folder access permission"));
      }
    } catch (error) {
      toast.error(
        "Error selecting folder:" +
          (error instanceof Error ? error.message : String(error))
      );
      console.error("Error selecting folder:", error);
      toast.success(t("Error occurred while selecting folder"));
    }
  };
  const handleImportNotesData = async () => {
    const result = await importNotesData();
    if (result === "cancel" || result === "failed") {
      return;
    }
    const { imported, skipped } = result as {
      imported: number;
      skipped: number;
    };
    toast.success(
      t("Imported {{imported}} records, skipped {{skipped}} existing records", {
        imported,
        skipped,
      })
    );
    handleFetchBooks();
  };
  const render = () => {
    return (
      <>
        {renderSwitchOption(dataSettingList)}
        {renderNoteSyncOptions()}
        {renderWordSyncOptions()}

        {stateRef.current.storageLocation && (
          <>
            <div className="setting-dialog-new-title">
              <Trans>Switch Library</Trans>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>

                <span
                  className="change-location-button"
                  onClick={() => {
                    handleSwitchLibrary();
                  }}
                >
                  <Trans>Select</Trans>
                </span>
              </div>
            </div>
            <p className="setting-option-subtitle">
              <Trans>
                {
                  "Switch between multiple libraries without affecting the original library."
                }
              </Trans>
            </p>
            <div className="setting-dialog-location-title">
              {stateRef.current.storageLocation}
            </div>
          </>
        )}

        <div className="setting-dialog-new-title">
          <Trans>Export all books</Trans>
          <span
            className="change-location-button"
            onClick={async () => {
              let books = await DatabaseService.getAllRecords("books");
              if (books.length > 0) {
                const result = await exportBooks(books);
                if (result === "success") {
                  toast.success(t("Export successful"), { id: "exporting" });
                } else if (result === "failed") {
                  toast.dismiss("exporting");
                  toast.error(t("Failed to export"), { id: "exporting" });
                }
              } else {
                toast(t("Nothing to export"));
              }
            }}
          >
            <Trans>Export</Trans>
          </span>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Export all notes</Trans>
          <select
            className="lang-setting-dropdown"
            value={stateRef.current.exportNotesFormat}
            onChange={async (event) => {
              const fmt = event.target.value as
                | "csv"
                | "md"
                | "txt"
                | "html"
                | "pdf"
                | "json"
                | "";
              if (!fmt) return;
              setState({ exportNotesFormat: "" });
              let books = await DatabaseService.getAllRecords("books");
              let notes = await DatabaseService.getAllRecords("notes");
              notes = notes.filter(
                (note: any) =>
                  note.notes &&
                  note.notes.length > 0 &&
                  note.notes !== "annotation"
              );
              if (notes.length > 0) {
                const result = await exportNotes(notes, books, fmt);
                if (result === "success") {
                  toast.success(t("Export successful"), { id: "exporting" });
                } else if (result === "failed") {
                  toast.error(t("Failed to export"), { id: "exporting" });
                }
              } else {
                toast(t("Nothing to export"));
              }
            }}
          >
            <option value="" className="lang-setting-option">
              {t("Select format")}
            </option>
            <option value="csv" className="lang-setting-option">
              CSV
            </option>
            <option value="md" className="lang-setting-option">
              Markdown
            </option>
            <option value="txt" className="lang-setting-option">
              TXT
            </option>
            <option value="html" className="lang-setting-option">
              HTML
            </option>
            <option value="pdf" className="lang-setting-option">
              PDF
            </option>
            <option value="json" className="lang-setting-option">
              JSON
            </option>
          </select>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Export all highlights</Trans>
          <select
            className="lang-setting-dropdown"
            value={stateRef.current.exportHighlightsFormat}
            onChange={async (event) => {
              const fmt = event.target.value as
                | "csv"
                | "md"
                | "txt"
                | "html"
                | "pdf"
                | "json"
                | "";
              if (!fmt) return;
              setState({ exportHighlightsFormat: "" });
              let books = await DatabaseService.getAllRecords("books");
              let notes = await DatabaseService.getAllRecords("notes");
              notes = notes.filter((note: any) => note.notes === "");
              if (notes.length > 0) {
                const result = await exportHighlights(notes, books, fmt);
                if (result === "success") {
                  toast.success(t("Export successful"), { id: "exporting" });
                } else if (result === "failed") {
                  toast.error(t("Failed to export"), { id: "exporting" });
                }
              } else {
                toast(t("Nothing to export"));
              }
            }}
          >
            <option value="" className="lang-setting-option">
              {t("Select format")}
            </option>
            <option value="csv" className="lang-setting-option">
              CSV
            </option>
            <option value="md" className="lang-setting-option">
              Markdown
            </option>
            <option value="txt" className="lang-setting-option">
              TXT
            </option>
            <option value="html" className="lang-setting-option">
              HTML
            </option>
            <option value="pdf" className="lang-setting-option">
              PDF
            </option>
            <option value="json" className="lang-setting-option">
              JSON
            </option>
          </select>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Export all dictionary history</Trans>
          <select
            className="lang-setting-dropdown"
            value={stateRef.current.exportWordsFormat}
            onChange={async (event) => {
              const fmt = event.target.value as "csv" | "json" | "";
              if (!fmt) return;
              setState({ exportWordsFormat: "" });
              let dictHistory = await DatabaseService.getAllRecords("words");
              let books = await DatabaseService.getAllRecords("books");
              if (dictHistory.length > 0) {
                const result = await exportDictionaryHistory(
                  dictHistory,
                  books,
                  fmt
                );
                if (result === "success") {
                  toast.success(t("Export successful"), { id: "exporting" });
                } else if (result === "failed") {
                  toast.error(t("Failed to export"), { id: "exporting" });
                }
              } else {
                toast(t("Nothing to export"));
              }
            }}
          >
            <option value="" className="lang-setting-option">
              {t("Select format")}
            </option>
            <option value="csv" className="lang-setting-option">
              CSV
            </option>
            <option value="json" className="lang-setting-option">
              JSON
            </option>
          </select>
        </div>
        <div className="setting-dialog-new-title">
          <Trans>Import notes, highlights and dictionary history</Trans>
          <span
            className="change-location-button"
            onClick={handleImportNotesData}
          >
            <Trans>Select</Trans>
          </span>
        </div>
        <p className="setting-option-subtitle">
          <Trans>
            {
              "Select previously exported CSV or JSON files to import notes, highlights and dictionary history back to the library"
            }
          </Trans>
        </p>

        <div className="setting-dialog-new-title">
          <Trans>Clear all data</Trans>
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
            }}
          >
            <span
              id="all-data-size"
              style={{ marginRight: "10px", opacity: 0.6, fontSize: 13 }}
            >
              {stateRef.current.allDataSize}
            </span>
            <span
              className="change-location-button"
              onClick={async () => {
                let answer = await vexPromptAsync(
                  t("Please type 'CLEAR' to confirm"),
                  "",
                  ""
                );
                window.vex.closeAll(); // 关闭对话框
                if (answer === "CLEAR") {
                  await clearAllData();
                  toast.success(t("Clear successful"));
                  setTimeout(() => {
                    reloadManager();
                  }, 300);
                } else if (answer) {
                  toast.error(t("Please type 'CLEAR' to confirm"));
                }
              }}
            >
              <Trans>Clear</Trans>
            </span>
          </div>
        </div>
      </>
    );
  };

  return render();
};

export default DataSetting;
