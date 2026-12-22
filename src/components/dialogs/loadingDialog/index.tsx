import { useTranslation } from "react-i18next";
import { Modal } from "../../ui";
import "./loadingDialog.css";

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
        className="loading-dialog-bar"
        role="progressbar"
        aria-label={t("Loading")}
      >
        <span />
      </div>
    </Modal>
  );
};
export default LoadingDialog;
