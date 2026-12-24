import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { CommonTool } from "../../utils/core";
import { downloadBook } from "../../utils/file/downloadBook";
import { isSupportedFile, supportedFormats } from "../../utils/file/formats";
import { importBook } from "../../utils/file/importBook";
import { vexPromptAsync } from "../../utils/ui/dialogs";
import "./importLocal.css";

/** Media types and endings, for the file picker. */
const ACCEPT = supportedFormats.reduce<Record<string, string[]>>(
  (accept, format) => {
    const type =
      CommonTool.getMimeType(format === ".fbz" ? "fb2" : format.slice(1)) ||
      "application/octet-stream";
    accept[type] = [...(accept[type] || []), format];
    return accept;
  },
  {}
);

interface Props {
  /** Told when a drop ends, so that the page stops showing where to drop. */
  handleDrag: (isDrag: boolean) => void;
}

const ImportLocal = ({ handleDrag }: Props) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleMode = useAppStore((s) => s.handleMode);
  const handleImportBookFunc = useAppStore((s) => s.handleImportBookFunc);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  const importFile = async (file: File) => {
    if (!(await importBook(file))) return;
    // Discover stays open to add more.
    if (!window.location.hash.startsWith("#/manager/discover"))
      navigate("/manager/home");
  };
  const importFiles = async (files: File[]) => {
    for (const file of files) await importFile(file);
    if (files.length) await useAppStore.getState().book.cloudSyncFunc();
  };

  useEffect(() => {
    handleImportBookFunc(importFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node))
        setIsMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  const { getRootProps, getInputProps } = useDropzone({
    accept: ACCEPT,
    onDrop: () => handleDrag(false),
    onDropAccepted: importFiles,
  });

  const importFolder = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files || [])];
    setIsMenuOpen(false);
    importFiles(files.filter((file) => isSupportedFile(file.name)));
  };

  const importFromOpds = () => {
    setIsMenuOpen(false);
    handleMode("discover");
    navigate("/manager/discover");
  };

  const importFromUrl = async () => {
    setIsMenuOpen(false);
    const answer = await vexPromptAsync(
      t("Enter book download URL or article URL"),
      "https://"
    );
    if (!answer) return;
    let url: URL | null = null;
    try {
      url = new URL(answer.trim());
    } catch {
      // The message below says so.
    }
    if (!url || !/^https?:$/.test(url.protocol)) {
      toast.error(t("Please enter a valid http or https URL"));
      return;
    }
    let file: File;
    try {
      file = await downloadBook(url);
    } catch (error) {
      console.error("The download failed", error);
      const reason = error instanceof Error ? error.message : String(error);
      toast.error(`${t("Import failed")}: ${reason}`);
      return;
    }
    await importFiles([file]);
  };

  return (
    <div {...getRootProps({ className: "import-from-local" })}>
      {/* The menu is inside the drop area, but isn't part of the button. */}
      <div
        ref={menuRef}
        className="import-menu"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="more-import-option"
          aria-label={t("More")}
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <span className="import-menu__arrow"></span>
        </button>
        {isMenuOpen && (
          <div className="more-options-dropdown" role="menu">
            <button
              type="button"
              role="menuitem"
              className="more-option-item"
              onClick={() => folderRef.current?.click()}
            >
              {t("Import folder")}
            </button>
            <input
              ref={folderRef}
              type="file"
              webkitdirectory=""
              multiple
              hidden
              onChange={importFolder}
            />
            <button
              type="button"
              role="menuitem"
              className="more-option-item"
              onClick={importFromOpds}
            >
              {t("From OPDS")}
            </button>
            <button
              type="button"
              role="menuitem"
              className="more-option-item"
              onClick={importFromUrl}
            >
              {t("From URL")}
            </button>
          </div>
        )}
      </div>
      <div className="animation-mask-local"></div>
      <span className="import-label">{t("Import")}</span>
      <input {...getInputProps({ id: "import-book-box" })} />
    </div>
  );
};

export default ImportLocal;
