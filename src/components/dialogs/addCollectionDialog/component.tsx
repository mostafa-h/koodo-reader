import { useLatest } from "../../../utils/hooks/useLatest";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { Button, Modal } from "../../ui";
import toast from "react-hot-toast";
import { ConfigService, CollectionUtil } from "../../../utils/core";
import {
  filterNonCollectionKeys,
  getMovedFromSuffix,
} from "../../../utils/reader/bookDrag";

const collectionUtil = new CollectionUtil(ConfigService);

const NEW_COLLECTION_OPTION = "New collection";

const AddCollectionDialog = () => {
  const currentBook = useAppStore((s) => s.book.currentBook);
  const isSelectBook = useAppStore((s) => s.manager.isSelectBook);
  const selectedBooks = useAppStore((s) => s.manager.selectedBooks);
  const dialogBooks = useAppStore((s) => s.collection.collectionDialogBooks);
  const handleAddCollectionDialog = useAppStore(
    (s) => s.handleAddCollectionDialog
  );
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleSelectedBooks = useAppStore((s) => s.handleSelectedBooks);
  const handleCollectionDialogBooks = useAppStore(
    (s) => s.handleCollectionDialogBooks
  );
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const { t } = useTranslation();
  const [isNew, setIsNew] = useState(true);
  const [collectionKey, setCollectionKey] = useState("");
  const [newName, setNewName] = useState("");
  const dialogBooksRef = useLatest(dialogBooks);

  useEffect(() => {
    return () => {
      if (dialogBooksRef.current && dialogBooksRef.current.length > 0) {
        handleCollectionDialogBooks([]);
      }
    };
  }, []);

  const handleCancel = () => {
    handleAddCollectionDialog(false);
  };

  const getBookKeys = (): string[] => {
    let bookKeys =
      dialogBooks && dialogBooks.length > 0
        ? dialogBooks
        : isSelectBook &&
            selectedBooks.includes(currentBook?.key)
          ? selectedBooks
          : currentBook?.key
            ? [currentBook.key]
            : [];
    return filterNonCollectionKeys(bookKeys).filter((key) => {
      return !collectionUtil.isDeletedKey(key);
    });
  };

  const handleComfirm = () => {
    let targetCollectionKey = collectionKey;
    if (isNew) {
      let name = newName.trim();
      if (!name) {
        toast(t("Collection name is required"));
        return;
      }
      if (collectionUtil.isCollectionNameExists(name)) {
        toast(t("Collection name already exists"));
        return;
      }
      let collection = collectionUtil.createCollection(name, []);
      if (!collection) {
        return;
      }
      targetCollectionKey = collection.key;
    }
    let collection = collectionUtil.getCollection(targetCollectionKey);
    if (!collection) {
      return;
    }
    let bookKeys = getBookKeys().filter((key) => {
      return collection!.books.indexOf(key) === -1;
    });
    if (bookKeys.length === 0) {
      toast(t("Duplicate book"));
      return;
    }
    let { added, movedFrom } = collectionUtil.addBooksToCollection(
      targetCollectionKey,
      bookKeys
    );
    if (added > 0 || movedFrom.length > 0) {
      toast.success(
        t("Addition successful") + getMovedFromSuffix(movedFrom)
      );
    }
    if (isSelectBook) {
      handleSelectBook(false);
      handleSelectedBooks([]);
    }
    handleAddCollectionDialog(false);
    handleActionDialog(false);
    handleFetchBooks();
  };

  const handleChange = (nextCollectionKey: string) => {
    if (nextCollectionKey === NEW_COLLECTION_OPTION) {
      setIsNew(true);
      setCollectionKey("");
    } else {
      setIsNew(false);
      setCollectionKey(nextCollectionKey);
    }
  };

  return (
    <Modal
      title={t("Add to collection")}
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
        <label className="ui-field">
          <span>{t("Collection")}</span>
          <select
            value={isNew ? NEW_COLLECTION_OPTION : collectionKey}
            onChange={(event) => handleChange(event.target.value)}
          >
            <option value={NEW_COLLECTION_OPTION}>{t("New collection")}</option>
            {collectionUtil.getCollectionList().map((collection) => (
              <option value={collection.key} key={collection.key}>
                {collection.name}
              </option>
            ))}
          </select>
        </label>
        {isNew && (
          <label className="ui-field">
            <span>{t("Collection name")}</span>
            <input
              type="text"
              value={newName}
              maxLength={100}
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

export default AddCollectionDialog;
