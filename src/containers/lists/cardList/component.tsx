import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import NoteContent from "../../../components/noteContent";
import IconButton from "../../../components/ui/iconButton";
import type Note from "../../../models/Note";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService, HighlightUtil } from "../../../utils/core";
import BookUtil from "../../../utils/file/bookUtil";
import DatabaseService from "../../../utils/storage/databaseService";
import { throttle } from "../../../utils/throttle";
import { getNoteDate, getNotePlace } from "./place";
import "./cardList.css";

const highlightUtil = new HighlightUtil(ConfigService);

/** More cards are drawn within this distance of the end. */
const LOOK_AHEAD = 300;

const editNote = (key: string) => {
  const { handleNoteKey, handleShowPopupNote } = useAppStore.getState();
  handleNoteKey(key);
  handleShowPopupNote(true);
};

/** `bookName` is "" while the books are read. */
const NoteCard = ({ note, bookName }: { note: Note; bookName: string }) => {
  const { t } = useTranslation();

  const showInBook = async () => {
    const book = await DatabaseService.getRecord(note.bookKey, "books");
    if (!book) {
      toast(t("Book not exists"));
      return;
    }
    ConfigService.setObjectConfig(
      note.bookKey,
      getNotePlace(note),
      "recordLocation"
    );
    useAppStore.getState().handleReadingBook(book);
    BookUtil.redirectBook(book);
  };

  const { color } = highlightUtil.getHighlightValue(
    note.color ?? "background-#FEF3CD"
  );
  return (
    <li className="card-list-item">
      <div className="note-card__top">
        <span>{getNoteDate(note.key)}</span>
        <IconButton
          icon="edit"
          size="sm"
          label={t("Edit")}
          onClick={() => editNote(note.key)}
        />
        <IconButton
          icon="open-book"
          size="sm"
          label={t("Show in the book")}
          onClick={showInBook}
        />
      </div>
      {note.notes && (
        <NoteContent
          className="note-card__note"
          content={note.notes}
          type={note.type}
        />
      )}
      {note.text && (
        <blockquote
          className="note-card__quote"
          style={{ "--mark": color } as CSSProperties}
        >
          {note.text}
        </blockquote>
      )}
      <p className="note-card__source">
        {t("From")} <cite>{bookName}</cite>
        {note.chapter && ` · ${note.chapter}`}
      </p>
    </li>
  );
};

interface Props {
  cards: Note[];
  /** By key; without those that are gone. Null until they are known. */
  bookNames: Map<string, string> | null;
}

/** Notes or highlights, more of them as the end comes near. */
const CardList = ({ cards, bookNames }: Props) => {
  const { t } = useTranslation();
  const step = window.innerHeight > 800 ? 24 : 16;
  const [count, setCount] = useState(step);
  const boxRef = useRef<HTMLUListElement>(null);

  const drawMore = () => {
    const box = boxRef.current;
    if (
      box &&
      box.scrollHeight - box.scrollTop - box.clientHeight < LOOK_AHEAD
    )
      setCount((now) => now + step);
  };
  const handleScroll = useMemo(() => throttle(drawMore, 100), []);
  // A large window has room for more than the first ones.
  useLayoutEffect(() => {
    if (count < cards.length) drawMore();
  });

  return (
    <ul className="card-list-container" ref={boxRef} onScroll={handleScroll}>
      {cards.slice(0, count).map((note) => (
        <NoteCard
          key={note.key}
          note={note}
          bookName={
            bookNames
              ? (bookNames.get(note.bookKey) ?? t("Unknown book"))
              : ""
          }
        />
      ))}
    </ul>
  );
};

export default CardList;
