import React from "react";
import "./bookCardItem.css";
import ActionDialog from "../dialogs/actionDialog";
import BookCover from "../ui/bookCover";
import Icon from "../ui/icon";
import BookProgress from "../bookProgress";
import { useTranslation } from "react-i18next";
import BookCoverFrame from "../bookCoverFrame";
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

export interface BookCardProps {
  book: BookModel;
  isSelected?: boolean;
  cardScale?: number;
  allBooksRef?: { current: BookModel[] };
  bookIndex?: number;
}

declare var window: any;

const BookCardItem: React.FC<BookCardProps> = (props) => {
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
    direction,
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
      x = x - 190;
    } else {
      x = x - 10;
    }
    const y =
      document.body.clientHeight - e.clientY > 250
        ? e.clientY - 10
        : e.clientY - 220;
    const pos = clampMenuPosition(
      x,
      y,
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
  const scale =
    props.cardScale ??
    parseFloat(ConfigService.getReaderConfig("cardScale") || "1");
  const isDisableCrop = ConfigService.getReaderConfig("isDisableCrop") === "yes";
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
          "book-list-item" +
          (isDropTarget ? " book-drop-target" : "") +
          (props.isSelected ? " is-selected" : "")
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
          className={
            "book-item-cover" +
            (showGenerated ? " is-generated" : "") +
            (isDisableCrop && !showGenerated ? " is-uncropped" : "")
          }
          role="button"
          tabIndex={0}
          aria-label={title + (props.book.author ? ", " + props.book.author : "")}
          onClick={(event) => {
            handleJump(event);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") handleJump(event as any);
          }}
          onMouseDown={(event) => {
            if (event.shiftKey) {
              event.preventDefault();
            }
          }}
          style={{
            height: `${(isDisableCrop ? 168 : 150) * scale}px`,
          }}
        >
          {showGenerated ? (
            <BookCover title={title} author={props.book.author} width={105 * scale} />
          ) : (
            <BookCoverFrame
              style={
                direction === "horizontal" || isDisableCrop
                  ? { width: "100%" }
                  : { alignSelf: "stretch" }
              }
            >
              <img
                src={cover}
                alt=""
                draggable={false}
                className="book-item-image"
                style={
                  direction === "horizontal" || isDisableCrop
                    ? { width: "100%" }
                    : { height: "100%" }
                }
                onLoad={(res: any) => {
                  if (
                    res.target.naturalHeight / res.target.naturalWidth >
                    150 / 105
                  ) {
                    setDirection("horizontal");
                  } else {
                    setDirection("vertical");
                  }
                }}
              ></img>
            </BookCoverFrame>
          )}
        </div>
        {isSelectBook || isHover ? (
          <button
            type="button"
            className={
              "book-selected-icon" + (props.isSelected ? " is-checked" : "")
            }
            aria-pressed={!!props.isSelected}
            aria-label={t("Select")}
            onClick={(event) => {
              handleSelectIconClick(event);
            }}
          >
            <Icon name="check" size={14} />
          </button>
        ) : null}

        <div className="book-item-meta">
          <p className="book-item-title" title={title}>
            {!isBookOffline && (
              <Icon name="cloud" size={13} className="book-download-action" />
            )}
            {title}
          </p>
          {props.book.author && (
            <p className="book-item-author">{props.book.author}</p>
          )}
          <div className="book-item-status">
            <BookProgress percentage={percentage} />
            {(isFavoriteBook() || isTopBook()) && (
              <span className="book-status-actions">
                {isFavoriteBook() && (
                  <Icon name="heart" size={13} className="book-heart-action" label={t("Favorites")} />
                )}
                {isTopBook() && (
                  <Icon name="pin" size={13} className="book-top-action" label={t("Pinned")} />
                )}
              </span>
            )}
            <button
              type="button"
              className="book-more-action"
              aria-label={t("More actions")}
              onClick={(event) => {
                handleMoreAction(event);
              }}
            >
              <Icon name="more" size={18} />
            </button>
          </div>
        </div>
      </div>

      {isOpenActionDialog && props.book.key === currentBook.key ? (
        <div className="action-dialog-parent">
          <ActionDialog {...(actionProps as any)} />
        </div>
      ) : null}
    </>
  );
};

export default React.memo(BookCardItem);
