import {
  useContext,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useTranslation } from "react-i18next";
import type Book from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { useMediaQuery } from "../../utils/hooks/useMediaQuery";
import {
  isBookDragEvent,
  parseBookDragData,
  setBookDragData,
} from "../../utils/reader/bookDrag";
import Icon from "../ui/icon";
import TileMenu from "./tileMenu";
import { TileListContext } from "./tileListContext";

interface Options {
  /** The book, or the collection dressed as one. */
  book: Book;
  /** For screen readers. */
  label: string;
  isFavorite: boolean;
  isPinned: boolean;
  /** The book's file isn't on this device. */
  isAway?: boolean;
  /** Missing where a click does nothing. */
  open?: () => void;
  /** Gets the books that were dropped on this tile, without itself. */
  handleDrop: (keys: string[]) => void;
}

/** What tiles of books and collections do in every view. */
export const useTile = ({
  book,
  label,
  isFavorite,
  isPinned,
  isAway,
  open,
  handleDrop,
}: Options) => {
  const { t } = useTranslation();
  const list = useContext(TileListContext);
  const isInTrash = useAppStore((s) => s.sidebar.mode === "trash");
  const isSelecting =
    useAppStore((s) => s.manager.isSelectBook) && !!list && !isInTrash;
  const isChosen = useAppStore((s) =>
    s.manager.selectedBooks.includes(book.key)
  );
  const isMenuHere = useAppStore(
    (s) => s.book.isOpenActionDialog && s.book.currentBook.key === book.key
  );
  const isTouch = useMediaQuery("(pointer: coarse)");
  const [menuAt, setMenuAt] = useState<{ left: number; top: number } | null>(
    null
  );
  const [isDropTarget, setIsDropTarget] = useState(false);
  const isDragged = useRef(false);
  const coverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuHere) setMenuAt(null);
  }, [isMenuHere]);

  const isSelected = isSelecting && isChosen;

  const press = (event: MouseEvent | KeyboardEvent) => {
    if (isSelecting) list!.toggle(book.key, event.shiftKey);
    else open?.();
  };
  const isPressable = isSelecting || !!open;

  const showMenu = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const box = event.currentTarget.getBoundingClientRect();
    // Pressed with the keyboard: no place of its own.
    const isPointer = event.clientX > 0 || event.clientY > 0;
    setMenuAt(
      isPointer
        ? { left: event.clientX, top: event.clientY }
        : { left: box.left, top: box.bottom }
    );
    const { handleReadingBook, handleActionDialog } = useAppStore.getState();
    handleReadingBook(book);
    handleActionDialog(true);
  };

  const markDrop = (event: DragEvent) => {
    if (isInTrash || isDragged.current || !isBookDragEvent(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDropTarget(true);
  };

  const outer = {
    onContextMenu: showMenu,
    draggable: !isInTrash && !isTouch,
    onDragStart: (event: DragEvent) => {
      const { selectedBooks } = useAppStore.getState().manager;
      setBookDragData(event, isSelected ? selectedBooks : [book.key]);
      isDragged.current = true;
      const cover = coverRef.current;
      if (cover) {
        const box = cover.getBoundingClientRect();
        event.dataTransfer.setDragImage(
          cover,
          Math.min(Math.max(event.clientX - box.left, 0), box.width),
          Math.min(Math.max(event.clientY - box.top, 0), box.height)
        );
      }
    },
    onDragEnd: () => {
      isDragged.current = false;
    },
    onDragEnter: markDrop,
    onDragOver: markDrop,
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node))
        setIsDropTarget(false);
    },
    onDrop: (event: DragEvent) => {
      setIsDropTarget(false);
      if (isInTrash || !isBookDragEvent(event)) return;
      event.preventDefault();
      event.stopPropagation();
      const keys = parseBookDragData(event).filter((key) => key !== book.key);
      if (keys.length) handleDrop(keys);
    },
  };

  /** For the element that opens the tile. */
  const opener = isPressable
    ? {
        role: "button",
        tabIndex: 0,
        "aria-label": label,
        onClick: press,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          press(event);
        },
      }
    : { role: "img", "aria-label": label };

  return {
    coverRef,
    className:
      (isSelected ? " is-selected" : "") +
      (isDropTarget ? " is-drop-target" : ""),
    outer,
    opener,
    /** For text beside the opener: the same for the mouse. */
    press: isPressable ? { onClick: press } : {},
    isPressable,
    tick: !isInTrash && list && (
      <button
        type="button"
        className="book-selected-icon"
        aria-label={t("Select")}
        aria-pressed={isSelected}
        onClick={(event) => {
          event.stopPropagation();
          list.toggle(book.key, isSelecting && event.shiftKey);
        }}
      >
        {isSelected && <Icon name="check" size={16} />}
      </button>
    ),
    actions: (
      <>
        {(isAway || isFavorite || isPinned) && (
          <span className="book-status-actions">
            {isAway && (
              <Icon name="cloud" size={13} label={t("Not on this device")} />
            )}
            {isFavorite && (
              <Icon
                name="heart"
                size={13}
                className="is-favorite"
                label={t("Favorites")}
              />
            )}
            {isPinned && <Icon name="pin" size={13} label={t("Pinned")} />}
          </span>
        )}
        <button
          type="button"
          className="book-more-action"
          aria-label={t("More")}
          onClick={showMenu}
        >
          <Icon name="more" size={20} />
        </button>
      </>
    ),
    menu: isMenuHere && menuAt && (
      <TileMenu key={`${menuAt.left},${menuAt.top}`} {...menuAt} />
    ),
  };
};

export type TileActions = ReturnType<typeof useTile>;
