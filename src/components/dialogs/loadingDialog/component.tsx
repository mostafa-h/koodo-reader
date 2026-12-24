import { useTranslation } from "react-i18next";
import { Modal } from "../../ui";
import "./loadingDialog.css";

/** Something runs that can't be stopped. */
const LoadingDialog = () => {
  const { t } = useTranslation();
  return (
    <Modal
      title={t("Please wait")}
      hideClose
      closeOnBackdrop={false}
      onClose={() => {}}
    >
      <div
        className="loading-dialog__bar"
        role="progressbar"
        aria-label={t("Loading")}
      />
    </Modal>
  );
};

export default LoadingDialog;
