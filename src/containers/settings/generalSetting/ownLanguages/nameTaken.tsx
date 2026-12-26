import { useTranslation } from "react-i18next";
import { Button, Modal } from "../../../../components/ui";

interface Props {
  name: string;
  onReplace: () => void;
  onKeepBoth: () => void;
  onClose: () => void;
}

/** What to do with a file whose name is there already. */
const NameTaken = ({ name, onReplace, onKeepBoth, onClose }: Props) => {
  const { t } = useTranslation();
  return (
    <Modal
      title={t("A translation with this name is here already")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button variant="secondary" onClick={onReplace}>
            {t("Replace it")}
          </Button>
          <Button onClick={onKeepBoth}>{t("Keep both")}</Button>
        </>
      }
    >
      <p className="ui-modal__subject">{name}</p>
    </Modal>
  );
};

export default NameTaken;
