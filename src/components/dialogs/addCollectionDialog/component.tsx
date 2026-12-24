import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import {
  filterNonCollectionKeys,
  getMovedFromSuffix,
} from "../../../utils/reader/bookDrag";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { Button, Modal } from "../../ui";

const collectionUtil = new CollectionUtil(ConfigService);
const MAX_LENGTH = 100;

/** Books that were dropped on each other, the selected ones, or this one. */
const getBooks = (): string[] => {
  const { collection, manager, book } = useAppStore.getState();
  const { key } = book.currentBook;
  const { isSelectBook, selectedBooks } = manager;
  const keys = collection.collectionDialogBooks.length
    ? collection.collectionDialogBooks
    : isSelectBook && selectedBooks.includes(key)
      ? selectedBooks
      : [key];
  return filterNonCollectionKeys(keys).filter(
    (item) => !collectionUtil.isDeletedKey(item)
  );
};

const AddCollectionDialog = () => {
  const { t } = useTranslation();
  const handleAddCollectionDialog = useAppStore(
    (s) => s.handleAddCollectionDialog
  );
  const [books] = useState(getBooks);
  const [collections] = useState(() => collectionUtil.getCollectionList());
  /** Empty for a new one. */
  const [chosen, setChosen] = useState("");
  const [name, setName] = useState("");
  const close = () => handleAddCollectionDialog(false);

  useEffect(
    () => () => useAppStore.getState().handleCollectionDialogBooks([]),
    []
  );

  const add = () => {
    const title = name.trim();
    const there = collectionUtil.getCollection(chosen)?.books ?? [];
    const problem = !books.length
      ? "Nothing to add"
      : !chosen && !title
        ? "Collection name is required"
        : !chosen && collectionUtil.isCollectionNameExists(title)
          ? "Collection name already exists"
          : books.every((key) => there.includes(key)) && "Duplicate book";
    if (problem) {
      toast(t(problem));
      return;
    }
    const key = chosen || collectionUtil.createCollection(title, [])!.key;
    const { movedFrom } = collectionUtil.addBooksToCollection(key, books);
    const store = useAppStore.getState();
    store.handleSelectBook(false);
    store.handleSelectedBooks([]);
    close();
    toast.success(t("Addition successful") + getMovedFromSuffix(movedFrom));
    store.handleFetchBooks();
  };

  return (
    <Modal
      title={t("Add to collection")}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t("Cancel")}
          </Button>
          <Button onClick={add}>{t("Add")}</Button>
        </>
      }
    >
      <div className="ui-form">
        <label className="ui-field">
          <span>{t("Collection")}</span>
          <select
            value={chosen}
            onChange={(event) => setChosen(event.target.value)}
          >
            <option value="">{t("New collection")}</option>
            {collections.map((collection) => (
              <option key={collection.key} value={collection.key}>
                {collection.name}
              </option>
            ))}
          </select>
        </label>
        {!chosen && (
          <label className="ui-field">
            <span>{t("Collection name")}</span>
            <input
              type="text"
              autoFocus
              maxLength={MAX_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={confirmOnEnter(add)}
            />
          </label>
        )}
      </div>
    </Modal>
  );
};

export default AddCollectionDialog;
