import React from "react";
import "./bookListItem.css";
import { useTranslation } from "react-i18next";
import BookCover from "../ui/bookCover";
import Icon from "../ui/icon";
import BookProgress from "../bookProgress";
import BookCoverFrame from "../bookCoverFrame";
import ActionDialog from "../dialogs/actionDialog";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { useBookItem } from "../bookItem/useBookItem";
import { getFileNameWithoutExtension } from "../../utils/common";
import {
  clampMenuPosition,
  estimateMenuHeight,
  CONTEXT_MENU_WIDTH,
} from "../../utils/common";
import { useAppStore } from "../../store/useAppStore";

import BookModel from "../../models/Book";

export interface BookItemProps {
  book: BookModel;
  isSelected?: boolean;
  allBooksRef?: { current: BookModel[] };
  bookIndex?: number;
}

declare var window: any;

const BookListItem: React.FC<BookItemProps> = (props) => {
  const { t } = useTranslation();
  const isOpenActionDialog = useAppStore((s) => s.book.isOpenActionDialog);
  const currentBook = useAppStore((s) => s.book.currentBook);
  const isSelectBook = useAppStore((s) => s.manager.isSelectBook);
  const selectedBooks = useAppStore((s) => s.manager.selectedBooks);
  const refreshBookKey = useAppStore((s) => s.manager.refreshBookKey);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const handleRefreshBookCover = useAppStore((s) => s.handleRefreshBookCover);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleSelectedBooks = useAppStore((s) => s.handleSelectedBooks);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleCollectionDialogBooks = useAppStore(
    (s) => s.handleCollectionDialogBooks
  );
  const handleAddCollectionDialog = useAppStore(
    (s) => s.handleAddCollectionDialog
  );
  const {
    left,
    setLeft,
    top,
    setTop,
    setDirection,
    isHover,
    setIsHover,
    cover,
    isCoverExist,
    isBookOffline,
    isDropTarget,
    handleJump,
    handleSelectIconClick,
    handleBookDragStart,
    handleBookDropDragOver,
    handleBookDropDragEnter,
    handleBookDropDragLeave,
    handleBookBookDrop,
    getPercentage,
    isFavoriteBook,
    isTopBook,
  } = useBookItem({
    ...props,
    refreshBookKey,
    isSelectBook,
    selectedBooks,
    handleRefreshBookCover,
    handleReadingBook,
    handleSelectBook,
    handleSelectedBooks,
    handleFetchBooks,
    handleCollectionDialogBooks,
    handleAddCollectionDialog,
  });

  const handleMoreAction = (event: any) => {
    event.preventDefault();
    const e = event || window.event;
    let x = e.clientX;
    if (x > document.body.clientWidth - 300) {
      x = x - 180;
    }
    const pos = clampMenuPosition(
      x,
      document.body.clientHeight - e.clientY > 250
        ? e.clientY
        : e.clientY - 200,
      CONTEXT_MENU_WIDTH,
      estimateMenuHeight(10)
    );
    setLeft(pos.left);
    setTop(pos.top);
    handleActionDialog(true);
    handleReadingBook(props.book);
  };

  const percentage = getPercentage();
  const actionProps = { left, top };
  const dropHandlers = {
    onDragOver: handleBookDropDragOver,
    onDragEnter: handleBookDropDragEnter,
    onDragLeave: handleBookDropDragLeave,
    onDrop: handleBookBookDrop,
  };

  const title =
    ConfigService.getReaderConfig("isUseOriginalName") === "yes"
      ? getFileNameWithoutExtension(props.book.path, props.book.name)
      : props.book.name;
  const showGenerated =
    !isCoverExist ||
    (props.book.format === "PDF" &&
      ConfigService.getReaderConfig("isDisablePDFCover") === "yes");

  return (
    <>
      <div
        className={
          "book-list-item-container tw:group tw:flex tw:items-center tw:gap-4 tw:py-2 tw:px-3 tw:rounded-md tw:hover:bg-surface-2" +
          (isDropTarget ? " book-drop-target" : "") +
          (props.isSelected ? " is-selected tw:bg-accent-soft" : "")
        }
        draggable
        onDragStart={handleBookDragStart}
        onContextMenu={(event) => {
          handleMoreAction(event);
        }}
        onMouseEnter={() => setIsHover(true)}
        onMouseLeave={() => setIsHover(false)}
        {...dropHandlers}
      >
        <div
          className="book-item-list-cover tw:relative tw:shrink-0 tw:cursor-pointer"
          onClick={(event) => {
            handleJump(event);
          }}
        >
          {showGenerated ? (
            <BookCover title={title} author={props.book.author} width={44} />
          ) : (
            <BookCoverFrame style={{ width: "100%" }}>
              <img
                src={cover}
                alt=""
                draggable={false}
                className="book-item-image"
                style={{ width: "100%" }}
                onLoad={(res: any) => {
                  if (
                    res.target.naturalHeight / res.target.naturalWidth >
                    74 / 47
                  ) {
                    setDirection("horizontal");
                  } else {
                    setDirection("vertical");
                  }
                }}
              />
            </BookCoverFrame>
          )}
          {isSelectBook || isHover ? (
            <button
              type="button"
              className={
                "book-selected-icon book-list-select" +
                (props.isSelected ? " is-checked" : "")
              }
              aria-pressed={!!props.isSelected}
              aria-label={t("Select")}
              onClick={(event) => {
                event.stopPropagation();
                handleSelectIconClick(event);
              }}
            >
              <Icon name="check" size={12} />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          className="tw:min-w-0 tw:flex-1 tw:text-left tw:bg-transparent tw:border-0 tw:p-0 tw:cursor-pointer tw:text-strong"
          onClick={(event) => {
            handleJump(event);
          }}
        >
          <span className="tw:flex tw:items-center tw:gap-1.5 tw:font-reading tw:text-md tw:font-medium tw:truncate">
            {!isBookOffline && (
              <Icon name="cloud" size={14} className="book-download-action" />
            )}
            <span className="tw:truncate">{title}</span>
          </span>
          <span className="tw:block tw:mt-0.5 tw:text-sm tw:text-muted tw:truncate">
            {props.book.author || t("Unknown author")}
          </span>
          <span className="tw:flex tw:mt-1 tw:md:hidden tw:max-w-40">
            <BookProgress percentage={percentage} className="tw:w-full" />
          </span>
        </button>

        <span className="tw:hidden tw:md:flex tw:w-40 tw:shrink-0">
          <BookProgress percentage={percentage} className="tw:w-full" />
        </span>
        <span className="book-status-actions tw:w-10 tw:shrink-0 tw:justify-end">
          {isFavoriteBook() && (
            <Icon name="heart" size={14} className="book-heart-action" label={t("Favorites")} />
          )}
          {isTopBook() && (
            <Icon name="pin" size={14} className="book-top-action" label={t("Pinned")} />
          )}
        </span>
        <button
          type="button"
          className="book-more-action tw:shrink-0"
          aria-label={t("More actions")}
          onClick={(event) => {
            handleMoreAction(event);
          }}
        >
          <Icon name="more" size={18} />
        </button>
      </div>
      {isOpenActionDialog && props.book.key === currentBook.key ? (
        <div className="action-dialog-parent">
          <ActionDialog {...(actionProps as any)} />
        </div>
      ) : null}
    </>
  );
};

export default React.memo(BookListItem);
