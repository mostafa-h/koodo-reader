import { useTranslation } from "react-i18next";
import React, { useEffect, useState } from "react";
import { Button, Modal } from "../../ui";
import toast from "react-hot-toast";
import { ConfigService, CollectionUtil } from "../../../utils/core";
import { useAppStore } from "../../../store/useAppStore";

const collectionUtil = new CollectionUtil(ConfigService);

const CollectionDialog = () => {
  const collectionDialogKey = useAppStore((s) => s.collection.collectionDialogKey);
  const handleCollectionDialog = useAppStore((s) => s.handleCollectionDialog);
  const handleCollectionDialogKey = useAppStore(
    (s) => s.handleCollectionDialogKey
  );
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const { t } = useTranslation();
  const [name, setName] = useState("");

  useEffect(() => {
    let collection = collectionUtil.getCollection(collectionDialogKey);
    if (collection) {
      setName(collection.name);
    }
  }, []);

  const closeDialog = () => {
    handleCollectionDialog(false);
    handleCollectionDialogKey("");
  };

  const handleCancel = () => {
    closeDialog();
  };

  const handleComfirm = () => {
    let trimmedName = name.trim();
    if (!trimmedName) {
      toast(t("Collection name is required"));
      return;
    }
    if (
      collectionUtil.isCollectionNameExists(
        trimmedName,
        collectionDialogKey
      )
    ) {
      toast(t("Collection name already exists"));
      return;
    }
    collectionUtil.updateCollection(collectionDialogKey, trimmedName);
    toast.success(t("Edition successful"));
    handleFetchBooks();
    handleActionDialog(false);
    closeDialog();
  };

  return (
    <Modal
      title={t("Edit collection")}
      onClose={handleCancel}
      footer={
        <>
          <Button variant="secondary" onClick={handleCancel}>
            {t("Cancel")}
          </Button>
          <Button onClick={handleComfirm}>{t("Save")}</Button>
        </>
      }
    >
      <label className="ui-field">
        <span>{t("Collection name")}</span>
        <input
          type="text"
          value={name}
          maxLength={100}
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              handleComfirm();
            }
          }}
        />
      </label>
    </Modal>
  );
};

export default CollectionDialog;
