import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Button, Chip, Icon } from "../../components/ui";
import CoversDialog from "../../components/dialogs/coversDialog";
import LibrarySwitcher from "../../components/librarySwitcher";
import BookModel from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import BookUtil from "../../utils/file/bookUtil";
import {
  CatalogBook,
  CatalogDraft,
  CatalogStatus,
  removeCatalogBook,
  saveCatalogBook,
  saveCatalogBooks,
  updateCatalogBook,
  useCatalogBooks,
} from "../../utils/catalog/catalogStore";
import { CoverJob, libraryCoverJobs } from "../../utils/catalog/bookCovers";
import { csvToDrafts } from "../../utils/catalog/csvImport";
import { isSameBook } from "../../utils/catalog/matching";
import { getProgress, useBookDetails } from "../home/useHomeData";
import { Availability, AVAILABILITY_LABELS } from "./copyBadges";
import ReadingCard from "./readingCard";
import RecordSheet, { RecordLike } from "./recordSheet";
import AddBookSheet from "./addBookSheet";
import { useLibraryRecords } from "./useLibraryRecords";
import "./readingList.css";

interface Entry {
  /** Record id, or "lib:" + book key for a finished library book. */
  id: string;
  title: string;
  author: string;
  cover?: string;
  availability: Availability[];
  rating?: number;
  sortDate: number;
  record?: CatalogBook;
  book?: BookModel;
}

type Filter = "all" | Availability | "none";
type Sort = "recent" | "title" | "author";

const FILTERS: Filter[] = ["all", "library", "print", "ebook", "audio", "none"];

const ReadingList: React.FC<{ status: CatalogStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const records = useCatalogBooks();
  const libraryBooks = useAppStore((s) => s.manager.books);
  const deletedBooks = useAppStore((s) => s.manager.deletedBooks);
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleDetailDialog = useAppStore((s) => s.handleDetailDialog);
  const mode = status === "want" ? "wishlist" : "read";

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CatalogDraft | null>(null);
  const [isAdding, setAdding] = useState(false);
  /** Ids of the picked entries; null when not selecting. */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [coverEntries, setCoverEntries] = useState<Entry[] | null>(null);
  // Stays the same when a draft is saved as a record, so the sheet keeps
  // its focus and scroll position.
  const [sheetKey, setSheetKey] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    handleMode(mode);
    setFilter("all");
    setQuery("");
    setSelectedId(null);
    setDraft(null);
    setPicked(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  // Search from the header shows results in the library list.
  useEffect(() => {
    if (isSearch) {
      handleMode("home");
      navigate("/manager/home");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearch]);

  // Books still in the library (not in the trash).
  const activeKeys = useMemo(() => {
    const deleted = new Set((deletedBooks || []).map((book: BookModel) => book.key));
    return (libraryBooks || [])
      .map((book) => book.key)
      .filter((key) => key && !deleted.has(key));
  }, [libraryBooks, deletedBooks]);
  const activeBooks = useLibraryRecords(activeKeys);
  const bookByKey = useMemo(
    () => new Map(activeBooks.map((book) => [book.key, book])),
    [activeBooks]
  );

  // On the Read page, finished e-books from the library are listed too,
  // unless a record already stands for them.
  const finishedBooks = useMemo(() => {
    if (status !== "read") return [];
    const linked = new Set(records.map((r) => r.linkedBookKey).filter(Boolean));
    return activeBooks.filter((book) => !linked.has(book.key) && getProgress(book.key) >= 1);
  }, [status, records, activeBooks]);

  const coverKeys = useMemo(
    () => [
      ...records
        .filter((r) => r.status === status && r.linkedBookKey && !r.cover)
        .map((r) => r.linkedBookKey as string),
      ...finishedBooks.map((book) => book.key),
    ],
    [records, status, finishedBooks]
  );
  const { covers } = useBookDetails(coverKeys);

  const entries: Entry[] = useMemo(() => {
    const fromRecords = records
      .filter((record) => record.status === status)
      .map((record): Entry => {
        const linked = record.linkedBookKey ? bookByKey.get(record.linkedBookKey) : undefined;
        return {
          id: record.id,
          title: record.title || "",
          author: record.author || "",
          cover: record.cover || (linked ? covers[linked.key] : undefined),
          availability: [...(linked ? (["library"] as Availability[]) : []), ...record.copies],
          rating: record.rating,
          sortDate:
            status === "read" && record.dateRead
              ? Date.parse(record.dateRead) || record.addedAt
              : record.addedAt,
          record,
        };
      });
    const fromLibrary = finishedBooks.map(
      (book): Entry => ({
        id: "lib:" + book.key,
        title: book.name || "",
        author: book.author || "",
        cover: covers[book.key],
        availability: ["library"],
        sortDate: Number(book.key) || 0,
        book,
      })
    );
    return [...fromRecords, ...fromLibrary];
  }, [records, status, finishedBooks, bookByKey, covers]);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: entries.length,
      library: 0,
      print: 0,
      ebook: 0,
      audio: 0,
      none: 0,
    };
    entries.forEach((entry) => {
      if (entry.availability.length === 0) result.none++;
      entry.availability.forEach((kind) => result[kind]++);
    });
    return result;
  }, [entries]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (filter === "none" && entry.availability.length > 0) return false;
      if (filter !== "all" && filter !== "none" && !entry.availability.includes(filter))
        return false;
      if (!needle) return true;
      return (
        entry.title.toLowerCase().includes(needle) ||
        entry.author.toLowerCase().includes(needle)
      );
    });
    const byText = (a: string, b: string) =>
      a.localeCompare(b, undefined, { sensitivity: "base" });
    return list.sort((a, b) =>
      sort === "title"
        ? byText(a.title, b.title)
        : sort === "author"
        ? byText(a.author, b.author) || byText(a.title, b.title)
        : b.sortDate - a.sortDate
    );
  }, [entries, filter, query, sort]);

  const selected: RecordLike | null = selectedId
    ? records.find((record) => record.id === selectedId) || null
    : draft;

  const openEntry = (entry: Entry) => {
    if (entry.record) {
      setDraft(null);
      setSelectedId(entry.record.id);
      setSheetKey(entry.record.id);
    } else if (entry.book) {
      // A finished library book: details are saved as a record on the
      // first change.
      setSelectedId(null);
      setSheetKey(entry.id);
      setDraft({
        title: entry.book.name || "",
        author: entry.book.author || "",
        isbn: entry.book.isbn || undefined,
        publisher: entry.book.publisher || undefined,
        status: "read",
        copies: [],
        linkedBookKey: entry.book.key,
        source: "manual",
      });
    }
  };
  const pick = (id: string) =>
    setPicked((ids) =>
      ids?.includes(id) ? ids.filter((other) => other !== id) : [...(ids || []), id]
    );
  const isAllPicked =
    !!picked && visible.length > 0 && visible.every((entry) => picked.includes(entry.id));
  /** List entries keep the picture's address, e-books a copy of it. */
  const coverJobs = async (list: Entry[]): Promise<CoverJob[]> => {
    const fromRecords = list.flatMap((entry): CoverJob[] =>
      entry.record
        ? [
            {
              name: entry.title,
              author: entry.author,
              isbn: entry.record.isbn,
              hasCover: !!entry.cover,
              save: async (cover) => {
                updateCatalogBook(entry.id, { cover });
              },
            },
          ]
        : []
    );
    const keys = list.flatMap((entry) => (entry.book ? [entry.book.key] : []));
    return [...fromRecords, ...(await libraryCoverJobs(keys))];
  };
  const closeSheet = () => {
    setSelectedId(null);
    setDraft(null);
  };
  const changeSelected = (patch: Partial<CatalogBook>) => {
    if (selectedId) {
      updateCatalogBook(selectedId, patch);
    } else if (draft) {
      const record = saveCatalogBook({ ...draft, ...patch });
      setDraft(null);
      setSelectedId(record.id);
    }
  };
  const openBook = (book: BookModel) => {
    closeSheet();
    handleReadingBook(book);
    BookUtil.redirectBook(book);
  };

  const importCsv = async (file: File) => {
    let text = "";
    try {
      text = await file.text();
    } catch {
      toast.error(t("Couldn't read the file"));
      return;
    }
    const { drafts } = csvToDrafts(text, status);
    if (drafts.length === 0) {
      toast.error(t("No books found in this file"));
      return;
    }
    const accepted: CatalogDraft[] = [];
    let duplicates = 0;
    drafts.forEach((item) => {
      if (records.some((r) => isSameBook(r, item)) || accepted.some((a) => isSameBook(a, item)))
        duplicates++;
      else accepted.push(item);
    });
    saveCatalogBooks(accepted);
    const want = accepted.filter((d) => d.status === "want").length;
    const read = accepted.length - want;
    const parts = [t("Imported {{count}} books", { count: accepted.length })];
    if (accepted.length > 0)
      parts.push(t("{{want}} to Wishlist, {{read}} to Read", { want, read }));
    if (duplicates > 0)
      parts.push(t("{{count}} already in your lists", { count: duplicates }));
    toast.success(parts.join(" · "), { duration: 6000 });
  };

  const title = status === "want" ? t("Wishlist") : t("Read");
  const summary =
    status === "want"
      ? t("Books you want to read, with or without a file.")
      : t("Books you've finished, in any format.");

  const renderCard = (entry: Entry) => (
    <li key={entry.id}>
      <ReadingCard
        title={entry.title}
        author={entry.author}
        cover={entry.cover}
        availability={entry.availability}
        rating={status === "read" ? entry.rating : undefined}
        isSelected={picked ? picked.includes(entry.id) : undefined}
        onClick={() => (picked ? pick(entry.id) : openEntry(entry))}
      />
    </li>
  );

  return (
    <div className="reading-list">
      <div className="reading-list__inner">
        <LibrarySwitcher />
        <header className="reading-list__header">
          <div className="reading-list__heading">
            <h1 className="reading-list__title">{title}</h1>
            <p className="reading-list__summary">
              {t("{{count}} books", { count: entries.length })} · {summary}
            </p>
          </div>
          <div className="reading-list__actions">
            <Button variant="secondary" icon="list" onClick={() => fileRef.current?.click()}>
              {t("Import CSV")}
            </Button>
            <Button icon="plus" onClick={() => setAdding(true)}>
              {t("Add book")}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) importCsv(file);
              }}
            />
          </div>
        </header>

        {entries.length > 0 && (
          <div className="reading-list__tools">
            <div className="reading-list__filters" role="group" aria-label={t("Copies")}>
              {FILTERS.map((value) => (
                <Chip
                  key={value}
                  selected={filter === value}
                  onClick={() => setFilter(value)}
                  disabled={value !== "all" && counts[value] === 0 && filter !== value}
                >
                  {value === "all"
                    ? t("All")
                    : value === "none"
                    ? t("No copy")
                    : t(AVAILABILITY_LABELS[value])}
                  <span className="reading-list__count">{counts[value]}</span>
                </Chip>
              ))}
            </div>
            {picked && (
              <div className="reading-list__selection">
                <span role="status">{t("{{count}} selected", { count: picked.length })}</span>
                <Button size="sm" variant="quiet" onClick={() => setPicked(null)}>
                  {t("Cancel")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPicked(isAllPicked ? [] : visible.map((entry) => entry.id))}
                >
                  {isAllPicked ? t("Deselect all") : t("Select all")}
                </Button>
                <Button
                  size="sm"
                  disabled={picked.length === 0}
                  onClick={() =>
                    setCoverEntries(entries.filter((entry) => picked.includes(entry.id)))
                  }
                >
                  {t("Get covers")}
                </Button>
              </div>
            )}
            <div className="reading-list__search-row" hidden={!!picked}>
              <label className="reading-list__search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("Filter by title or author")}
                  aria-label={t("Filter by title or author")}
                />
              </label>
              <label className="reading-list__sort">
                <span className="ui-visually-hidden">{t("Sort by")}</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="recent">
                    {status === "read" ? t("Recently read") : t("Recently added")}
                  </option>
                  <option value="title">{t("Title")}</option>
                  <option value="author">{t("Author")}</option>
                </select>
              </label>
              <Button size="sm" variant="secondary" onClick={() => setPicked([])}>
                {t("Select")}
              </Button>
            </div>
          </div>
        )}

        {entries.length === 0 ? (
          <div className="reading-list__empty">
            <span className="reading-list__empty-icon" aria-hidden="true">
              <Icon name={status === "want" ? "bookmark" : "check"} size={28} />
            </span>
            <h2>{status === "want" ? t("Your wishlist is empty") : t("No books here yet")}</h2>
            <p>
              {status === "want"
                ? t("Save books you want to read. You don't need a file: search Open Library, type the details, or import a Goodreads or StoryGraph CSV.")
                : t("Log books you've read in print, as e-books elsewhere or as audiobooks. Books you finish in this app show up here too.")}
            </p>
            <div className="reading-list__empty-actions">
              <Button icon="plus" onClick={() => setAdding(true)}>
                {t("Add book")}
              </Button>
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                {t("Import CSV")}
              </Button>
            </div>
          </div>
        ) : visible.length === 0 ? (
          <div className="reading-list__empty reading-list__empty--small" role="status">
            <p>{t("No books match this filter")}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              {t("Show all books")}
            </Button>
          </div>
        ) : (
          <ul className="reading-list__grid">{visible.map(renderCard)}</ul>
        )}
      </div>

      {selected && (
        <RecordSheet
          key={sheetKey}
          record={selected}
          libraryBooks={activeBooks}
          libraryCovers={covers}
          onChange={changeSelected}
          onRemove={() => {
            if (selected.id) removeCatalogBook(selected.id);
            closeSheet();
            toast(t("Removed from list"));
          }}
          onOpenBook={openBook}
          onClose={closeSheet}
        />
      )}
      {coverEntries && (
        <CoversDialog
          loadJobs={() => coverJobs(coverEntries)}
          onChanged={() => {
            if (coverEntries.some((entry) => entry.book)) handleFetchBooks();
          }}
          onClose={() => {
            setCoverEntries(null);
            setPicked(null);
          }}
        />
      )}
      {isAdding && (
        <AddBookSheet
          status={status}
          records={records}
          onOpenRecord={(id) => {
            setAdding(false);
            setDraft(null);
            setSelectedId(id);
            setSheetKey(id);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
};

export default ReadingList;
