import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { Button, Modal } from "../../ui";

const collectionUtil = new CollectionUtil(ConfigService);

/** Another name for a collection. */
const CollectionDialog = () => {
  const { t } = useTranslation();
  const key = useAppStore((s) => s.collection.collectionDialogKey);
  const [name, setName] = useState(
    () => collectionUtil.getCollection(key)?.name ?? ""
  );

  const close = () => {
    const store = useAppStore.getState();
    store.handleCollectionDialog(false);
    store.handleCollectionDialogKey("");
  };

  const save = () => {
    if (!name.trim()) {
      toast(t("Collection name is required"));
      return;
    }
    if (collectionUtil.isCollectionNameExists(name, key)) {
      toast(t("Collection name already exists"));
      return;
    }
    collectionUtil.updateCollection(key, name);
    close();
    toast.success(t("Edition successful"));
    useAppStore.getState().handleFetchBooks();
  };

  return (
    <Modal
      title={t("Edit collection")}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t("Cancel")}
          </Button>
          <Button onClick={save}>{t("Save")}</Button>
        </>
      }
    >
      <div className="ui-form">
        <label className="ui-field">
          <span>{t("Collection name")}</span>
          <input
            type="text"
            autoFocus
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={confirmOnEnter(save)}
          />
        </label>
      </div>
    </Modal>
  );
};

export default CollectionDialog;
