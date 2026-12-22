import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as Tabs from "@radix-ui/react-tabs";
import { BookCover, Button, Icon, Sheet } from "../../../components/ui";
import {
  CatalogBook,
  CatalogStatus,
  CopyKind,
  saveCatalogBook,
} from "../../../utils/catalog/catalogStore";
import { isSameBook, normalizeIsbn } from "../../../utils/catalog/matching";
import {
  OpenLibraryResult,
  searchOpenLibrary,
} from "../../../utils/catalog/openLibrary";
import SwitchRow from "../../../components/readerSettings/switchRow";
import "./addBookSheet.css";

interface Props {
  status: CatalogStatus;
  records: CatalogBook[];
  /** Opens a record's details (closes this sheet). */
  onOpenRecord: (id: string) => void;
  onClose: () => void;
}

const COPIES: [CopyKind, string][] = [
  ["print", "Print copy"],
  ["ebook", "E-book elsewhere"],
  ["audio", "Audiobook"],
];

const AddBookSheet: React.FC<Props> = ({ status, records, onOpenRecord, onClose }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OpenLibraryResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const searchId = useRef(0);

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [isbn, setIsbn] = useState("");
  const [year, setYear] = useState("");
  const [copies, setCopies] = useState<CopyKind[]>([]);
  const [titleError, setTitleError] = useState(false);

  const listName = status === "want" ? t("Wishlist") : t("Read");
  const existing = (book: { title: string; author: string; isbn?: string }) =>
    records.find((record) => isSameBook(record, book));

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const id = ++searchId.current;
    setLoading(true);
    setError("");
    try {
      const found = await searchOpenLibrary(query);
      if (id === searchId.current) setResults(found);
    } catch (err) {
      if (id === searchId.current) {
        setResults(null);
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (id === searchId.current) setLoading(false);
    }
  };

  const addResult = (result: OpenLibraryResult) => {
    const { sourceId, ...fields } = result;
    saveCatalogBook({
      ...fields,
      status,
      copies: [],
      source: "openlibrary",
      sourceId,
    });
  };

  const addManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError(true);
      (document.getElementById("add-book-title") as HTMLInputElement)?.focus();
      return;
    }
    const record = saveCatalogBook({
      title: title.trim(),
      author: author.trim(),
      isbn: normalizeIsbn(isbn) || undefined,
      year: year.trim() || undefined,
      status,
      copies,
      source: "manual",
    });
    onOpenRecord(record.id);
  };

  return (
    <Sheet title={t("Add a book to {{list}}", { list: listName })} onClose={onClose}>
      <Tabs.Root value={tab} onValueChange={setTab} className="add-book">
        <Tabs.List className="add-book__tabs" aria-label={t("How to add")}>
          <Tabs.Trigger value="search" className="add-book__tab">
            {t("Search Open Library")}
          </Tabs.Trigger>
          <Tabs.Trigger value="manual" className="add-book__tab">
            {t("Enter manually")}
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="search" className="add-book__panel">
          <form className="add-book__search" role="search" onSubmit={runSearch}>
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Title, author or ISBN")}
              aria-label={t("Title, author or ISBN")}
              autoFocus
            />
            <Button type="submit" size="sm" disabled={loading || !query.trim()}>
              {t("Search")}
            </Button>
          </form>
          <p className="add-book__hint">
            {t("Book details and covers come from Open Library, a free catalog by the Internet Archive.")}
          </p>

          <div aria-live="polite" aria-busy={loading}>
            {loading && <p className="add-book__status">{t("Searching…")}</p>}
            {error && (
              <div className="add-book__error" role="alert">
                <p>{t("Couldn't reach Open Library.")}</p>
                <p className="add-book__error-detail">
                  {t("Check your connection, or enter the book manually.")}
                </p>
                <Button size="sm" variant="secondary" onClick={() => setTab("manual")}>
                  {t("Enter manually")}
                </Button>
              </div>
            )}
            {!loading && results && results.length === 0 && (
              <p className="add-book__status">{t("No books found. Try fewer words.")}</p>
            )}
          </div>
          {!loading && results && results.length > 0 && (
            <ul className="add-book__results">
              {results.map((result) => {
                const match = existing(result);
                return (
                  <li key={result.sourceId || result.title} className="add-book__result">
                    <BookCover
                      src={result.cover}
                      title={result.title}
                      author={result.author}
                      width={48}
                    />
                    <div className="add-book__result-text">
                      <span className="add-book__result-title">{result.title}</span>
                      <span className="add-book__result-meta">
                        {[result.author, result.year].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    {match ? (
                      <Button
                        size="sm"
                        variant="quiet"
                        icon="check"
                        onClick={() => onOpenRecord(match.id)}
                        aria-label={t("{{title}} is in your lists. View", { title: result.title })}
                      >
                        {match.status === "want" ? t("In wishlist") : t("Already read")}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon="plus"
                        onClick={() => addResult(result)}
                        aria-label={t("Add {{title}}", { title: result.title })}
                      >
                        {t("Add")}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Tabs.Content>

        <Tabs.Content value="manual" className="add-book__panel">
          <form className="add-book__form" onSubmit={addManual} noValidate>
            <label className="add-book__field">
              <span>
                {t("Title")} <span aria-hidden="true">*</span>
              </span>
              <input
                id="add-book-title"
                type="text"
                value={title}
                required
                aria-invalid={titleError || undefined}
                aria-describedby={titleError ? "add-book-title-error" : undefined}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTitleError(false);
                }}
              />
              {titleError && (
                <span id="add-book-title-error" className="add-book__field-error">
                  {t("Enter a title")}
                </span>
              )}
            </label>
            <label className="add-book__field">
              <span>{t("Author")}</span>
              <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </label>
            <div className="add-book__row">
              <label className="add-book__field">
                <span>{t("ISBN")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                />
              </label>
              <label className="add-book__field">
                <span>{t("Year")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </label>
            </div>
            <fieldset className="add-book__copies">
              <legend>{t("Copies you have")}</legend>
              {COPIES.map(([kind, label]) => (
                <SwitchRow
                  key={kind}
                  variant="panel"
                  title={t(label)}
                  isEnabled={copies.includes(kind)}
                  onClick={() =>
                    setCopies((prev) =>
                      prev.includes(kind) ? prev.filter((c) => c !== kind) : [...prev, kind]
                    )
                  }
                />
              ))}
            </fieldset>
            <div className="add-book__actions">
              <Button type="submit" icon="plus">
                {t("Add to {{list}}", { list: listName })}
              </Button>
            </div>
          </form>
        </Tabs.Content>
      </Tabs.Root>
    </Sheet>
  );
};

export default AddBookSheet;
