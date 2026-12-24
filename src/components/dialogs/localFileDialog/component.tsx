import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button, Modal } from "../../ui";
import { useAppStore } from "../../../store/useAppStore";
import LazyLottie from "../../lazyLottie";
import toast from "react-hot-toast";
import { ConfigService } from "../../../utils/core";
import {
  exportToLocalFile,
  LocalFileManager,
} from "../../../utils/file/localFile";
import { confirmBrowserStorageWarningAsync } from "../../../utils/ui/dialogs";
import { isTauri } from "../../../utils/opds/httpFetch";
import { hasNativeFolder } from "../../../utils/mobile/nativeFolder";
import { APP_NAME } from "../../../constants/brand";

const LocalFileDialog = () => {
  const handleLocalFileDialog = useAppStore((s) => s.handleLocalFileDialog);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isFinish, setIsFinish] = useState(false);
  const [status, setStatus] = useState<{
    hasAccess: boolean;
    needsReauthorization: boolean;
    directoryName?: string;
  }>({
    hasAccess: false,
    needsReauthorization: false,
    directoryName: "",
  });

  useEffect(() => {
    LocalFileManager.getPermissionStatus().then((nextStatus) => {
      setStatus(nextStatus);
    });
  }, []);

  const handleClose = () => {
    handleLocalFileDialog(false);
  };
  const showMessage = (message: string) => {
    toast(t(message));
  };
  const handleSelectFolder = async () => {
    if (!LocalFileManager.isSupported()) {
      showMessage("Your browser doesn't support local file access");
      return;
    }

    try {
      const directoryHandle = await LocalFileManager.requestDirectoryAccess();

      if (directoryHandle) {
        toast.loading(
          t("Granting access to local folder, please wait"),
          {
            id: "local-folder-access",
          }
        );
        let fileList = await LocalFileManager.listFiles("config");
        if (fileList.length > 0 && fileList.indexOf("books.db") > -1) {
        } else {
          try {
            await exportToLocalFile();
          } catch (error) {
            console.error("Could not copy the library", error);
            await LocalFileManager.clearStoredAccess();
            toast.dismiss("local-folder-access");
            toast.error(
              t(
                "Your library couldn't be copied to this folder. It is still safe inside the app."
              )
            );
            return;
          }
        }
        toast.dismiss("local-folder-access");
        setIsFinish(true);
        ConfigService.setItem("isUseLocal", "yes");
        showMessage("Local folder access granted successfully");
        handleFetchBooks();
        setTimeout(() => {
          navigate("/manager/home");
        }, 2000);
      } else {
        showMessage("Failed to get folder access permission");
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error("Error selecting folder:" + errorMessage);
      console.error("Error selecting folder:", error);
      showMessage("Error occurred while selecting folder");
    }
  };

  const keepInApp = async () => {
    const useBrowserStorage = await confirmBrowserStorageWarningAsync(true);
    if (!useBrowserStorage) return;
    ConfigService.setItem("isUseLocal", "no");
    handleClose();
  };
  const authorize = async () => {
    await LocalFileManager.ensureDirectoryAccess();
    setIsFinish(true);
    handleFetchBooks();
    setTimeout(() => {
      navigate("/manager/home");
    }, 2000);
  };

  return (
    <Modal
      title={t("Never lose your data")}
      size="md"
      onClose={handleClose}
      footer={
        !isFinish && (
          <>
            <Button variant="secondary" onClick={keepInApp}>
              {isTauri()
                ? t("Keep my data inside the app")
                : t("Continue to store in the browser")}
            </Button>
            {status.needsReauthorization ? (
              <Button onClick={authorize}>{t("Authorize")}</Button>
            ) : (
              <Button onClick={handleSelectFolder}>{t("Select folder")}</Button>
            )}
          </>
        )
      }
    >
      {isFinish ? (
        <>
          <LazyLottie
            animation="success"
            loop={false}
            style={{ height: 80, width: "100%" }}
          />
          <p style={{ textAlign: "center" }}>{t("Setup successful")}</p>
        </>
      ) : (
        <>
          <LazyLottie
            animation="safe"
            loop={false}
            style={{ height: 120, width: "100%" }}
          />
          <p>
            {status.needsReauthorization && isTauri()
              ? t("{{app}} needs to open your library folder again:", {
                  app: APP_NAME,
                }) +
                " " +
                status.directoryName
              : status.needsReauthorization
                ? t("Need to reauthorize the access to directory") +
                  " " +
                  status.directoryName +
                  ", " +
                  t(
                    "Please click the allow on every visit button to avoid this popup once and for all"
                  )
                : t(
                    "Grant access to local folder to save your data and reduce the risk of data loss"
                  )}
          </p>
          {hasNativeFolder() && (
            <p className="ui-modal__muted">
              {t(
                "Open Documents, make a new folder there and choose it. Android doesn't allow the whole storage or the Download folder itself."
              )}
            </p>
          )}
        </>
      )}
    </Modal>
  );
};

export default LocalFileDialog;
