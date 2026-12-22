import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { Button, Modal } from "../../ui";
import toast from "react-hot-toast";
import { ConfigService, CollectionUtil } from "../../../utils/core";

const collectionUtil = new CollectionUtil(ConfigService);

const NEW_SHELF_OPTION = "New shelf";

const AddDialog = () => {
  const currentBook = useAppStore((s) => s.book.currentBook);
  const selectedBooks = useAppStore((s) => s.manager.selectedBooks);
  const isSelectBook = useAppStore((s) => s.manager.isSelectBook);
  const mode = useAppStore((s) => s.sidebar.mode);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const handleAddDialog = useAppStore((s) => s.handleAddDialog);
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleSelectedBooks = useAppStore((s) => s.handleSelectedBooks);
  const { t } = useTranslation();
  const [isNew, setIsNew] = useState(true);
  const [selectedShelfTitle, setShelfTitle] = useState("");
  const [newName, setNewName] = useState("");
  const [actionType, setActionType] = useState("copy");

  const handleCancel = () => {
    handleAddDialog(false);
  };
  const deleteKeyFromShelf = (key: string) => {
    ConfigService.deleteFromMapConfig(shelfTitle, key, "shelfList");
    if (collectionUtil.isCollection(key)) {
      let collection = collectionUtil.getCollection(key);
      if (collection) {
        collection.books.forEach((bookKey) => {
          ConfigService.deleteFromMapConfig(
            shelfTitle,
            bookKey,
            "shelfList"
          );
        });
      }
    }
  };
  const handleComfirm = () => {
    let targetShelfTitle: string = selectedShelfTitle;
    let shelfList = ConfigService.getAllMapConfig("shelfList");

    if (isNew) {
      targetShelfTitle = newName.trim();
      if (!targetShelfTitle) {
        toast(t("Shelf Title is Empty"));
        return;
      }
      if (shelfList.hasOwnProperty(targetShelfTitle)) {
        toast(t("Duplicate shelf"));
        return;
      }
      ConfigService.setListConfig(targetShelfTitle, "sortedShelfList");
    }
    if (!targetShelfTitle) {
      toast(t("Shelf Title is Empty"));
      return;
    }
    if (
      !isSelectBook &&
      shelfList[targetShelfTitle] &&
      shelfList[targetShelfTitle].indexOf(currentBook.key) > -1
    ) {
      toast(t("Duplicate book"));
      return;
    }
    if (isSelectBook) {
      selectedBooks.forEach((item) => {
        if (actionType === "move") {
          deleteKeyFromShelf(item);
        }
        ConfigService.setMapConfig(targetShelfTitle, item, "shelfList");
      });
      handleSelectBook(!isSelectBook);
      if (isSelectBook) {
        handleSelectedBooks([]);
      }
    } else {
      if (actionType === "move") {
        deleteKeyFromShelf(currentBook.key);
      }

      ConfigService.setMapConfig(
        targetShelfTitle,
        currentBook.key,
        "shelfList"
      );
    }

    handleAddDialog(false);
    toast.success(t("Addition successful"));
    handleActionDialog(false);
    handleMode("shelf");
    setTimeout(() => {
      handleShelf(targetShelfTitle);
    }, 1000);
  };
  const shelfTitleList = Array.from(
    new Set([
      ...(ConfigService.getAllListConfig("sortedShelfList") || []),
      ...Object.keys(ConfigService.getAllMapConfig("shelfList")),
    ])
  ).filter((item) => item !== NEW_SHELF_OPTION);

  return (
    <Modal
      title={t("Add to shelf")}
      onClose={handleCancel}
      footer={
        <>
          <Button variant="secondary" onClick={handleCancel}>
            {t("Cancel")}
          </Button>
          <Button onClick={handleComfirm}>{t("Add")}</Button>
        </>
      }
    >
      <div className="ui-form">
        {mode === "shelf" && (
          <label className="ui-field">
            <span>{t("Action")}</span>
            <select
              value={actionType}
              onChange={(event) => setActionType(event.target.value)}
            >
              <option value="copy">{t("Copy to")}</option>
              <option value="move">{t("Move to")}</option>
            </select>
          </label>
        )}
        <label className="ui-field">
          <span>{t("Shelf")}</span>
          <select
            value={isNew ? NEW_SHELF_OPTION : selectedShelfTitle}
            onChange={(event) => {
              const value = event.target.value;
              setIsNew(value === NEW_SHELF_OPTION);
              setShelfTitle(value === NEW_SHELF_OPTION ? "" : value);
            }}
          >
            <option value={NEW_SHELF_OPTION}>{t("New shelf")}</option>
            {shelfTitleList.map((item) => (
              <option value={item} key={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </label>
        {isNew && (
          <label className="ui-field">
            <span>{t("Shelf name")}</span>
            <input
              type="text"
              value={newName}
              autoFocus
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  handleComfirm();
                }
              }}
            />
          </label>
        )}
      </div>
    </Modal>
  );
};

export default AddDialog;
