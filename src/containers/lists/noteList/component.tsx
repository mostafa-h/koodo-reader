import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import NoteTag from "../../../components/noteTag";
import type Book from "../../../models/Book";
import type Note from "../../../models/Note";
import { useAppStore } from "../../../store/useAppStore";
import DatabaseService from "../../../utils/storage/databaseService";
import EmptyPage from "../../emptyPage";
import CardList from "../cardList";
import { filterNotes, getBookChoices } from "./filter";
import "./noteList.css";

/** The books the notes are from; null until they are read. */
const useNotedBooks = (notes: Note[]) => {
  const [books, setBooks] = useState<Book[] | null>(null);
  const keys = [...new Set(notes.map((note) => note.bookKey))].sort().join();
  const source = useAppStore((s) => s.manager.books);
  useEffect(() => {
    let isGone = false;
    DatabaseService.getRecordsByKeys(keys.split(","), "books").then(
      (found) => isGone || setBooks(found),
      (error) => console.error("Books could not be read", error)
    );
    return () => {
      isGone = true;
    };
  }, [keys, source]);
  return books;
};

const NoteList = ({ page }: { page: string }) => {
  const { t } = useTranslation();
  const all = useAppStore((s) =>
    page === "highlight" ? s.reader.highlights : s.reader.notes
  );
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const searchResults = useAppStore((s) => s.manager.searchResults);
  const handleFetchNotes = useAppStore((s) => s.handleFetchNotes);
  const [isLoaded, setIsLoaded] = useState(false);
  const [bookKey, setBookKey] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  useEffect(() => {
    Promise.resolve(handleFetchNotes()).finally(() => setIsLoaded(true));
  }, [handleFetchNotes]);

  // The store's notes, so that an edit shows in the results as well.
  const notes = useMemo(() => {
    if (!isSearch) return all;
    const found = new Set(
      (searchResults as unknown as Note[]).map(({ key }) => key)
    );
    return all.filter(({ key }) => found.has(key));
  }, [all, isSearch, searchResults]);

  const books = useNotedBooks(all);
  const bookNames = useMemo(
    () => books && new Map(books.map(({ key, name }) => [key, name])),
    [books]
  );
  const choices = useMemo(() => getBookChoices(books || []), [books]);

  if (!all.length) return isLoaded ? <EmptyPage /> : null;
  const cards = filterNotes(notes, bookKey, tags);
  return (
    <div className="note-list-container-parent">
      <div className="note-list-header">
        <NoteTag tag={tags} handleTag={setTags} isRemovable />
        <label className="note-list-books">
          <span>{t("Filter by book")}</span>
          <select
            value={bookKey}
            onChange={(event) => setBookKey(event.target.value)}
          >
            <option value="">{t("Please select")}</option>
            {bookKey && !choices.some(({ key }) => key === bookKey) && (
              <option value={bookKey}>{t("Unknown book")}</option>
            )}
            {choices.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {cards.length ? (
        <CardList
          key={[bookKey, isSearch, ...tags].join()}
          cards={cards}
          bookNames={bookNames}
        />
      ) : (
        <p className="note-list-nothing">{t("No results found")}</p>
      )}
    </div>
  );
};

/** Notes and highlights each start without a filter. */
const NoteListPage = () => {
  const page = useLocation().pathname.split("/")[2];
  return <NoteList key={page} page={page} />;
};

export default NoteListPage;
