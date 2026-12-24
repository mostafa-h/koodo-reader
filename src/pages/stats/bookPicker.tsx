import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Icon from "../../components/ui/icon";
import type Book from "../../models/Book";
import Popover from "./popover";

interface Props {
  /** The books with reading time, by name. */
  books: Book[];
  /** "" stands for all books. */
  chosen: string;
  onChoose: (key: string) => void;
}

const BookPicker = ({ books, chosen, onChoose }: Props) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [words, setWords] = useState("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const found = useMemo(() => {
    const wanted = words.trim().toLocaleLowerCase();
    return books.filter((b) => b.name.toLocaleLowerCase().includes(wanted));
  }, [books, words]);

  // When the list has its place, so that nothing scrolls to where it was.
  useEffect(() => {
    if (isOpen) fieldRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  const change = (next: boolean) => {
    setWords("");
    setIsOpen(next);
  };
  const option = (key: string, name: string, author?: string) => (
    <button
      key={key}
      type="button"
      className={"stats-book-option" + (key === chosen ? " is-selected" : "")}
      aria-pressed={key === chosen}
      onClick={() => {
        change(false);
        onChoose(key);
      }}
    >
      <span className="stats-book-option-tick">
        {key === chosen && <Icon name="check" size={14} />}
      </span>
      <span className="stats-book-option-text">
        <span className="stats-book-option-name">{name}</span>
        {author && <span className="stats-book-option-author">{author}</span>}
      </span>
    </button>
  );

  return (
    <Popover
      className="stats-book-picker"
      popoverClassName="stats-book-popover"
      label={t("Filter by book")}
      isOpen={isOpen}
      onOpenChange={change}
      align="right"
      isFlexible
      button={(props) => (
        <button
          type="button"
          className="stats-range-pill stats-book-trigger is-active"
          {...props}
        >
          <span className="stats-book-trigger-name">
            {books.find((b) => b.key === chosen)?.name ?? t("All books")}
          </span>
          <Icon name="chevron-down" size={14} />
        </button>
      )}
    >
      <p className="stats-book-popover-title">{t("Filter by book")}</p>
      <input
        ref={fieldRef}
        className="stats-book-search"
        type="text"
        aria-label={t("Filter by book")}
        placeholder={t("Search {{count}} books", { count: books.length })}
        value={words}
        onChange={(event) => setWords(event.target.value)}
      />
      <div className="stats-book-options">
        {option("", t("All books"))}
        {found.map((b) =>
          option(b.key, b.name, b.author || t("Unknown Author"))
        )}
        {!found.length && (
          <p className="stats-book-empty">{t("No results found")}</p>
        )}
      </div>
    </Popover>
  );
};

export default BookPicker;
