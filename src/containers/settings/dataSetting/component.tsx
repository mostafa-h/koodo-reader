import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../../store/useAppStore";
import type { ExportFormat } from "../../../utils/file/export";
import {
  exportFrom,
  NOTE_FORMATS,
  WORD_FORMATS,
  type ExportKind,
} from "../../../utils/file/exportFrom";
import { importNotesData } from "../../../utils/file/import";
import { LocalFileManager } from "../../../utils/file/localFile";
import { ConfigService } from "../../../utils/core";
import { isFolderMode } from "../../../utils/storage/databaseService";
import {
  clearAllData,
  getStorageLocation,
  reloadManager,
} from "../../../utils/storage/libraryData";
import { vexPromptAsync } from "../../../utils/ui/dialogs";
import { Row, SelectRow, SmallButton } from "../parts";
import { SERVICES } from "./services";
import ServiceSwitch from "./serviceSwitch";

const EXPORTS: {
  kind: ExportKind;
  title: string;
  formats: typeof NOTE_FORMATS;
}[] = [
  { kind: "notes", title: "Export all notes", formats: NOTE_FORMATS },
  { kind: "highlights", title: "Export all highlights", formats: NOTE_FORMATS },
  {
    kind: "words",
    title: "Export all dictionary history",
    formats: WORD_FORMATS,
  },
];

/** Another folder with another library. */
const LibraryFolder = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const [folder, setFolder] = useState(getStorageLocation() || "");

  useEffect(() => {
    LocalFileManager.getPermissionStatus().then(({ directoryName }) => {
      if (directoryName) setFolder(directoryName);
    });
  }, []);

  const select = async () => {
    try {
      const picked = await LocalFileManager.requestDirectoryAccess();
      if (!picked) {
        toast.error(t("Failed to get folder access permission"));
        return;
      }
      setFolder(picked.name);
      ConfigService.setItem("isUseLocal", "yes");
      toast.success(t("Local folder access granted successfully"));
      handleFetchBooks();
      setTimeout(() => navigate("/manager/home"), 2000);
    } catch (error) {
      console.error("Could not switch the library", error);
      toast.error(t("Error occurred while selecting folder"));
    }
  };

  return (
    <Row
      title={t("Switch Library")}
      hint={
        <>
          {t(
            "Switch between multiple libraries without affecting the original library."
          )}
          {folder && (
            <>
              <br />
              {folder}
            </>
          )}
        </>
      }
    >
      <SmallButton onClick={select}>{t("Select")}</SmallButton>
    </Row>
  );
};

const DataSetting = () => {
  const { t } = useTranslation();
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);

  const importNotes = async () => {
    const outcome = await importNotesData();
    if (typeof outcome === "string") return;
    const { imported, skipped } = outcome;
    toast.success(
      t(
        "Imported {{imported}} records, skipped {{skipped}} existing records",
        { imported, skipped }
      )
    );
    handleFetchBooks();
  };

  const clear = async () => {
    const question = t("Please type 'CLEAR' to confirm");
    const answer = await vexPromptAsync(question);
    if (answer === false) return;
    if (answer !== "CLEAR") {
      toast.error(question);
      return;
    }
    await clearAllData();
    toast.success(t("Clear successful"));
    setTimeout(reloadManager, 300);
  };

  return (
    <>
      {SERVICES.map((service) => (
        <ServiceSwitch key={service.setting} service={service} />
      ))}
      {isFolderMode() && <LibraryFolder />}
      <Row title={t("Export all books")}>
        <SmallButton onClick={() => exportFrom("books", "all")}>
          {t("Export")}
        </SmallButton>
      </Row>
      {EXPORTS.map(({ kind, title, formats }) => (
        <SelectRow
          key={kind}
          title={t(title)}
          value=""
          choices={[
            { value: "", label: t("Select format") },
            ...formats.map(([value, label]) => ({ value, label })),
          ]}
          onChange={(format) => {
            if (format) exportFrom(kind, "all", format as ExportFormat);
          }}
        />
      ))}
      <Row
        title={t("Import notes, highlights and dictionary history")}
        hint={t(
          "Select previously exported CSV or JSON files to import notes, highlights and dictionary history back to the library"
        )}
      >
        <SmallButton onClick={importNotes}>{t("Select")}</SmallButton>
      </Row>
      <Row title={t("Clear all data")}>
        <SmallButton onClick={clear}>{t("Clear")}</SmallButton>
      </Row>
    </>
  );
};

export default DataSetting;
