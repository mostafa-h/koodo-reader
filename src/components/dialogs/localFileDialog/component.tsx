import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { APP_NAME } from "../../../constants/brand";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { exportToLocalFile, LocalFileManager } from "../../../utils/file/localFile";
import { hasNativeFolder } from "../../../utils/mobile/nativeFolder";
import { isTauri } from "../../../utils/opds/httpFetch";
import { confirmBrowserStorageWarningAsync } from "../../../utils/ui/dialogs";
import { Button, Icon, Modal } from "../../ui";
import "./localFileDialog.css";

/** Copies the library into the folder, unless there is one in it already. */
const fillFolder = async (): Promise<boolean> => {
  // Fails when the folder can't be read: it may hold a library then.
  if (await LocalFileManager.readDatabase("books.db")) return true;
  try {
    await exportToLocalFile();
    return true;
  } catch (error) {
    console.error("The library could not be copied", error);
    await LocalFileManager.clearStoredAccess();
    return false;
  }
};

/** Where the library is kept: in the app, or in a folder. */
const LocalFileDialog = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleLocalFileDialog = useAppStore((s) => s.handleLocalFileDialog);
  /** The folder that has to be allowed again. */
  const [folder, setFolder] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const close = () => handleLocalFileDialog(false);

  useEffect(() => {
    let isGone = false;
    LocalFileManager.getPermissionStatus().then(
      ({ needsReauthorization, directoryName }) => {
        if (!isGone && needsReauthorization) setFolder(directoryName ?? "");
      }
    );
    return () => {
      isGone = true;
    };
  }, []);

  const keepInApp = async () => {
    if (!(await confirmBrowserStorageWarningAsync(true))) return;
    ConfigService.setItem("isUseLocal", "no");
    close();
  };

  const open = async () => {
    const id = "local-folder-access";
    if (!LocalFileManager.isSupported()) {
      toast(t("Your browser doesn't support local file access"));
      return;
    }
    setIsBusy(true);
    try {
      const picked =
        folder === null
          ? await LocalFileManager.requestDirectoryAccess()
          : await LocalFileManager.ensureDirectoryAccess();
      if (!picked) {
        toast.error(t("The folder could not be opened"));
        return;
      }
      toast.loading(t("Opening the folder, please wait"), { id });
      if (!(await fillFolder())) {
        toast.error(
          t(
            "Your library couldn't be copied to this folder. It is still safe inside the app."
          ),
          { id }
        );
        return;
      }
      ConfigService.setItem("isUseLocal", "yes");
      toast.success(t("Local folder access granted successfully"), { id });
      setIsDone(true);
      useAppStore.getState().handleFetchBooks();
      setTimeout(() => navigate("/manager/home"), 2000);
    } catch (error) {
      console.error("The library folder could not be set up", error);
      toast.error(t("Error occurred while selecting folder"), { id });
    } finally {
      setIsBusy(false);
    }
  };

  const getText = () => {
    if (folder === null)
      return t(
        "Choose a folder for your library. Your books and notes are then ordinary files that you can see and back up."
      );
    if (isTauri())
      return (
        <>
          {t("{{app}} needs to open your library folder again:", {
            app: APP_NAME,
            nsSeparator: false,
          })}{" "}
          <strong>{folder}</strong>
        </>
      );
    const [before, after] = t(
      'The browser asks again for access to {{folder}}, choose "Allow on every visit" and it won\'t ask any more',
      { folder: "\n" }
    ).split("\n");
    return (
      <>
        {before}
        <strong>{folder}</strong>
        {after}
      </>
    );
  };

  return (
    <Modal
      title={t("Never lose your data")}
      size="md"
      onClose={close}
      footer={
        !isDone && (
          <>
            <Button variant="secondary" disabled={isBusy} onClick={keepInApp}>
              {isTauri()
                ? t("Keep my data inside the app")
                : t("Keep my data in the browser")}
            </Button>
            <Button disabled={isBusy} onClick={open}>
              {folder === null ? t("Select folder") : t("Authorize")}
            </Button>
          </>
        )
      }
    >
      {isDone ? (
        <div className="local-file-dialog" data-done>
          <span className="local-file-dialog__icon is-done">
            <Icon name="check" size={28} />
          </span>
          <p>{t("Setup successful")}</p>
        </div>
      ) : (
        <div className="local-file-dialog">
          <span className="local-file-dialog__icon">
            <Icon name="folder" size={28} />
          </span>
          <p>{getText()}</p>
          {hasNativeFolder() && (
            <p className="ui-modal__muted">
              {t(
                "Open Documents, make a new folder there and choose it. Android doesn't allow the whole storage or the Download folder itself."
              )}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
};

export default LocalFileDialog;
