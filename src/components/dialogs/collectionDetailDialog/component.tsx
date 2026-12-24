import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type Book from "../../../models/Book";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import DatabaseService from "../../../utils/storage/databaseService";
import BookCardItem from "../../bookCardItem";
import { IconButton, Modal } from "../../ui";
import "./collectionDetailDialog.css";

const collectionUtil = new CollectionUtil(ConfigService);

/** The books of a collection, newest first. */
const CollectionDetailDialog = () => {
  const { t } = useTranslation();
  const key = useAppStore((s) => s.collection.currentCollectionKey);
  // Read again whenever the library was.
  const library = useAppStore((s) => s.manager.books);
  const handleCollectionDetailDialog = useAppStore(
    (s) => s.handleCollectionDetailDialog
  );
  const [books, setBooks] = useState<Book[] | null>(null);

  useEffect(() => {
    let isGone = false;
    const keys = [...(collectionUtil.getCollection(key)?.books ?? [])];
    DatabaseService.getRecordsByKeys(keys, "books").then((found: Book[]) => {
      if (isGone) return;
      const byKey = new Map(found.map((book) => [book.key, book]));
      setBooks(keys.reverse().flatMap((item) => byKey.get(item) ?? []));
    });
    return () => {
      isGone = true;
    };
  }, [key, library]);

  const remove = (book: Book) => {
    collectionUtil.removeBooksFromCollection(key, [book.key]);
    toast.success(t("Removal successful"));
    useAppStore.getState().handleFetchBooks();
  };

  return (
    <Modal
      title={collectionUtil.getCollection(key)?.name ?? ""}
      size="lg"
      onClose={() => handleCollectionDetailDialog(false)}
    >
      {books?.length === 0 && (
        <p className="ui-modal__muted">{t("No books in this collection")}</p>
      )}
      {!!books?.length && (
        <div className="collection-detail">
          {books.map((book) => (
            <div key={book.key} className="collection-detail__item">
              <BookCardItem book={book} cardScale={1} />
              <IconButton
                icon="close"
                size="sm"
                className="collection-detail__remove"
                label={`${t("Remove from collection")}: ${book.name}`}
                title={t("Remove from collection")}
                onClick={() => remove(book)}
              />
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};

export default CollectionDetailDialog;
