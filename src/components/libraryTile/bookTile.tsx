import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { plainText } from "../../containers/home/useHomeData";
import type Book from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import BookUtil from "../../utils/file/bookUtil";
import {
  getBookRecordLocation,
  isFavoriteKey,
  isTopKey,
} from "../../utils/reader/bookConfigCache";
import { filterNonCollectionKeys } from "../../utils/reader/bookDrag";
import CoverPicture from "./coverPicture";
import { LOOKS, type TileView } from "./looks";
import { useCover } from "./useCover";
import { useTile } from "./useTile";

const getTitle = (book: Book): string => {
  const file =
    ConfigService.getReaderConfig("isUseOriginalName") === "yes" &&
    book.path?.split(/[/\\]/).pop();
  return (file && file.replace(/(.)\.[^.]*$/, "$1")) || book.name;
};

const useIsAway = (book: Book): boolean => {
  const [isAway, setIsAway] = useState(false);
  useEffect(() => {
    let isGone = false;
    BookUtil.isBookOffline(book.key)
      .then((isHere) => isGone || setIsAway(isHere === false))
      .catch((error) => console.error("A book could not be looked up", error));
    return () => {
      isGone = true;
    };
  }, [book]);
  return isAway;
};

const openBook = (book: Book) => {
  useAppStore.getState().handleReadingBook(book);
  BookUtil.redirectBook(book);
};

const askForCollection = (keys: string[]) => {
  const { handleCollectionDialogBooks, handleAddCollectionDialog } =
    useAppStore.getState();
  handleCollectionDialogBooks(keys);
  handleAddCollectionDialog(true);
};

const BookTile = ({ book, view }: { book: Book; view: TileView }) => {
  const { t } = useTranslation();
  const isInTrash = useAppStore((s) => s.sidebar.mode === "trash");
  const cover = useCover(book);
  const title = getTitle(book);
  const description = useMemo(
    () => (view === "cover" ? plainText(book.description) : ""),
    [book.description, view]
  );
  const tile = useTile({
    book,
    label: [title, book.author].filter(Boolean).join(", "),
    isFavorite: isFavoriteKey(book.key),
    isPinned: isTopKey(book.key),
    isAway: useIsAway(book),
    open: isInTrash ? undefined : () => openBook(book),
    handleDrop: (keys) => {
      const books = filterNonCollectionKeys(keys);
      if (books.length) askForCollection([book.key, ...books]);
    },
  });

  const author = book.author || (view === "card" ? "" : t("Unknown author"));
  const Look = LOOKS[view];
  return (
    <>
      <Look
        tile={tile}
        picture={
          <CoverPicture cover={cover} title={title} author={book.author} />
        }
        isDrawn={cover === ""}
        title={title}
        byline={
          view === "cover"
            ? [author, book.publisher].filter(Boolean).join(" · ")
            : author
        }
        description={description}
        percentage={getBookRecordLocation(book.key)?.percentage}
      />
      {tile.menu}
    </>
  );
};

export default BookTile;
