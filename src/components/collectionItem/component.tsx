import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import type Book from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../utils/core";
import type { Collection } from "../../utils/core/collectionUtil";
import {
  getCollectionPercentage,
  isCollectionFavorite,
  isTopKey,
} from "../../utils/reader/bookConfigCache";
import {
  filterNonCollectionKeys,
  getMovedFromSuffix,
} from "../../utils/reader/bookDrag";
import DatabaseService from "../../utils/storage/databaseService";
import CoverPicture from "../libraryTile/coverPicture";
import { LOOKS, type TileView } from "../libraryTile/looks";
import { useCover } from "../libraryTile/useCover";
import { useTile } from "../libraryTile/useTile";
import Icon from "../ui/icon";
import "./collectionItem.css";

const collectionUtil = new CollectionUtil(ConfigService);

interface Props {
  collection: Collection;
  view: TileView;
  /** The covers are read again when the store's list was loaded again. */
  source?: unknown;
}

const SmallCover = ({ book }: { book: Book }) => (
  <CoverPicture
    cover={useCover(book)}
    title={book.name}
    author={book.author}
  />
);

/** The books whose covers show: the last four, newest first. */
const useNewestBooks = (keys: string[], source: unknown) => {
  const [books, setBooks] = useState<Book[]>([]);
  const refreshBookKey = useAppStore((s) => s.manager.refreshBookKey);
  const shown = keys.slice(-4).reverse();
  const isRefreshed = shown.includes(refreshBookKey) && refreshBookKey;
  const load = () => {
    let isGone = false;
    DatabaseService.getRecordsByKeys(shown, "books").then(
      (found) => isGone || setBooks(found),
      (error) => console.error("Books could not be read", error)
    );
    return () => {
      isGone = true;
    };
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [shown.join(), source]);
  // The key is taken back at once; that must not stop the reading.
  useEffect(() => {
    if (isRefreshed) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRefreshed]);
  return books;
};

const CollectionItem = ({ collection, view, source }: Props) => {
  const { t } = useTranslation();
  const isInTrash = useAppStore((s) => s.sidebar.mode === "trash");
  const books = useNewestBooks(collection.books, source);
  const count = collection.books.length;
  const byline = t("{{count}} books", { count });

  const tile = useTile({
    book: collectionUtil.getCollectionAsBook(collection),
    label: `${collection.name}, ${byline}`,
    isFavorite: isCollectionFavorite(collection),
    isPinned: isTopKey(collection.key),
    open: () => {
      const { handleCurrentCollectionKey, handleCollectionDetailDialog } =
        useAppStore.getState();
      if (!isInTrash)
        ConfigService.setListConfig(collection.key, "recentBooks");
      handleCurrentCollectionKey(collection.key);
      handleCollectionDetailDialog(true);
    },
    handleDrop: (keys) => {
      const added = filterNonCollectionKeys(keys).filter(
        (key) => !collection.books.includes(key)
      );
      if (!added.length) return;
      const { movedFrom } = collectionUtil.addBooksToCollection(
        collection.key,
        added
      );
      toast.success(t("Added to collection") + getMovedFromSuffix(movedFrom));
      const { handleSelectBook, handleSelectedBooks, handleFetchBooks } =
        useAppStore.getState();
      handleSelectBook(false);
      handleSelectedBooks([]);
      handleFetchBooks();
    },
  });

  const Look = LOOKS[view];
  return (
    <>
      <Look
        tile={tile}
        picture={
          <span className={"collection-covers" + (count ? "" : " is-empty")}>
            {count ? (
              <>
                {books.map((book) => (
                  <span className="collection-covers__book" key={book.key}>
                    <SmallCover book={book} />
                  </span>
                ))}
                <span className="collection-covers__count" aria-hidden="true">
                  {count}
                </span>
              </>
            ) : (
              <Icon name="layers" size={view === "list" ? 18 : 28} />
            )}
          </span>
        }
        title={collection.name}
        mark={<Icon name="layers" size={14} className="collection-mark" />}
        byline={byline}
        percentage={getCollectionPercentage(collection)}
      />
      {tile.menu}
    </>
  );
};

export default CollectionItem;
