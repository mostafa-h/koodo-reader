import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../../components/ui/button";
import ViewMode, { useCardScale } from "../../../components/viewMode/component";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import type { Collection } from "../../../utils/core/collectionUtil";
import DatabaseService from "../../../utils/storage/databaseService";
import EmptyPage from "../../emptyPage";
import TileList from "../tileList";
import type { TileView } from "../tileList/rows";
import "../bookList/bookList.css";

const collectionUtil = new CollectionUtil(ConfigService);

interface Entry {
  key: string;
  collection?: Collection;
}

/** What is in the trash and still exists; null until that is known. */
const useTrash = () => {
  const deletedBooks = useAppStore((s) => s.manager.deletedBooks);
  const isLoaded = useAppStore((s) => !!s.manager.books);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    let isGone = false;
    DatabaseService.getAllRecordKeys("books").then((keys) => {
      const known = new Set(keys);
      const found = deletedBooks.flatMap(({ key }): Entry[] => {
        const collection = collectionUtil.getCollection(key);
        if (collection) return [{ key, collection }];
        return known.has(key) ? [{ key }] : [];
      });
      if (!isGone) setEntries(found);
    });
    return () => {
      isGone = true;
    };
  }, [deletedBooks, isLoaded]);
  return { entries, source: deletedBooks };
};

const DeletedBookList = () => {
  const { t } = useTranslation();
  const viewMode = useAppStore((s) => s.manager.viewMode) as TileView;
  const handleDeleteDialog = useAppStore((s) => s.handleDeleteDialog);
  const { entries, source } = useTrash();
  const { scale } = useCardScale();

  if (!entries) return null;
  if (!entries.length) return <EmptyPage />;
  return (
    <>
      <div className="book-list-header">
        <div className="book-list-heading">
          <h1>{t("Trash")}</h1>
          <p>{t("{{count}} books", { count: entries.length })}</p>
        </div>
        <div className="book-list-header-right">
          <Button
            variant="quiet"
            size="sm"
            icon="trash"
            className="is-danger"
            onClick={() => handleDeleteDialog(true)}
          >
            {t("Delete all books")}
          </Button>
          <ViewMode />
        </div>
      </div>
      <div className="book-list-container-parent">
        <div className="book-list-container">
          <TileList
            tiles={entries}
            view={viewMode}
            scale={scale}
            source={source}
            resetKey="trash"
          />
        </div>
      </div>
    </>
  );
};

export default DeletedBookList;
