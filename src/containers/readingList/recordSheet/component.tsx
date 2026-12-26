import React, { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import KeptCover from "../../../components/keptCover";
import { Button, Icon, Sheet } from "../../../components/ui";
import BookModel from "../../../models/Book";
import {
  CatalogBook,
  CatalogDraft,
  CatalogStatus,
  CopyKind,
} from "../../../utils/catalog/catalogStore";
import { findMatches } from "../../../utils/catalog/matching";
import RecordEditor from "./recordEditor";
import "./recordSheet.css";

export type RecordLike = CatalogBook | CatalogDraft;

interface Props {
  record: RecordLike;
  libraryBooks: BookModel[];
  libraryCovers: Record<string, string | undefined>;
  /** Saves a change. A draft (no id) becomes a record on its first change. */
  onChange: (patch: Partial<CatalogBook>) => void;
  onRemove: () => void;
  onOpenBook: (book: BookModel) => void;
  onClose: () => void;
}

const COPY_OPTIONS: { kind: CopyKind; label: string; hint: string }[] = [
  { kind: "print", label: "Print copy", hint: "A paper book on your shelf" },
  { kind: "ebook", label: "E-book elsewhere", hint: "Kindle, Apple Books, another app" },
  { kind: "audio", label: "Audiobook", hint: "Audible, Libby, a CD" },
];

const SOURCE_LABELS: Record<string, string> = {
  openlibrary: "Added from Open Library",
  csv: "Imported from a CSV file",
  manual: "Added by hand",
  discover: "Added from Discover",
};

const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const Star: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const RecordSheet: React.FC<Props> = ({
  record,
  libraryBooks,
  libraryCovers,
  onChange,
  onRemove,
  onOpenBook,
  onClose,
}) => {
  const { t } = useTranslation();
  const uid = useId();
  const [isEditing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notes, setNotes] = useState(record.notes || "");
  const [copyNote, setCopyNote] = useState(record.copyNote || "");
  useEffect(() => setConfirmRemove(false), [record.id]);

  const linked = record.linkedBookKey
    ? libraryBooks.find((book) => book.key === record.linkedBookKey)
    : undefined;
  const suggestions = linked
    ? []
    : findMatches(
        { title: record.title, author: record.author, isbn: record.isbn },
        libraryBooks
      ).slice(0, 3);
  const cover = record.cover || (linked ? libraryCovers[linked.key] : undefined);

  const setStatus = (status: CatalogStatus) => {
    if (status === record.status) return;
    onChange(
      status === "read" && !record.dateRead
        ? { status, dateRead: today() }
        : { status }
    );
  };
  const toggleCopy = (kind: CopyKind) => {
    const copies = record.copies.includes(kind)
      ? record.copies.filter((c) => c !== kind)
      : [...record.copies, kind];
    onChange({ copies });
  };
  const statusKeys = (e: React.KeyboardEvent) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      const next: CatalogStatus = record.status === "want" ? "read" : "want";
      setStatus(next);
      (
        e.currentTarget.querySelector(`[data-status="${next}"]`) as HTMLElement
      )?.focus();
    }
  };
  const ratingKeys = (e: React.KeyboardEvent) => {
    const current = record.rating || 0;
    let next = current;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = Math.min(5, current + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = Math.max(1, current - 1);
    else return;
    e.preventDefault();
    onChange({ rating: next });
    (e.currentTarget.querySelector(`[data-rating="${next}"]`) as HTMLElement)?.focus();
  };

  const meta = [record.year, record.publisher, record.pages ? t("{{count}} pages", { count: record.pages }) : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <Sheet title={record.title} hideTitle onClose={onClose} className="record-sheet">
      {isEditing && (
        <RecordEditor
          record={record}
          libraryCover={linked ? libraryCovers[linked.key] : undefined}
          isLinked={!!linked}
          onSave={(patch) => {
            onChange(patch);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      )}
      <div className="record-sheet__hero" hidden={isEditing}>
        <div className="record-sheet__cover">
          <KeptCover src={cover} title={record.title} author={record.author} width={96} />
        </div>
        <div className="record-sheet__heading">
          <p className="record-sheet__title" aria-hidden="true">
            {record.title}
          </p>
          {record.author && <p className="record-sheet__author">{record.author}</p>}
          {meta && <p className="record-sheet__meta">{meta}</p>}
          {record.isbn && (
            <p className="record-sheet__meta">
              {t("ISBN")} {record.isbn}
            </p>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon="edit"
            className="record-sheet__edit"
            onClick={() => setEditing(true)}
          >
            {t("Edit details")}
          </Button>
        </div>
      </div>

      <div
        className="record-sheet__status"
        role="radiogroup"
        aria-label={t("List")}
        onKeyDown={statusKeys}
      >
        {(
          [
            ["want", "Want to read", "bookmark"],
            ["read", "Read", "check"],
          ] as const
        ).map(([status, label, icon]) => {
          const on = record.status === status;
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-status={status}
              className={"record-sheet__status-option" + (on ? " is-on" : "")}
              onClick={() => setStatus(status)}
            >
              <Icon name={icon} size={16} />
              {t(label)}
            </button>
          );
        })}
      </div>

      <section className="record-sheet__section" aria-labelledby={uid + "copies"}>
        <h3 id={uid + "copies"} className="record-sheet__label">
          {t("Copies you have")}
        </h3>

        <div className={"record-sheet__library" + (linked ? " is-linked" : "")}>
          <span className="record-sheet__library-icon" aria-hidden="true">
            <Icon name="library" size={18} />
          </span>
          <div className="record-sheet__library-text">
            <span className="record-sheet__library-title">{t("E-book in this library")}</span>
            {linked ? (
              <span className="record-sheet__library-desc">
                {linked.name}
                {linked.format ? ` · ${linked.format.toUpperCase()}` : ""}
              </span>
            ) : (
              <span className="record-sheet__library-desc">
                {t("Not linked to a file in your library")}
              </span>
            )}
          </div>
          {linked && (
            <div className="record-sheet__library-actions">
              <Button size="sm" onClick={() => onOpenBook(linked)}>
                {t("Start reading")}
              </Button>
              <Button
                size="sm"
                variant="quiet"
                onClick={() => onChange({ linkedBookKey: undefined })}
              >
                {t("Unlink")}
              </Button>
            </div>
          )}
        </div>
        {!linked && suggestions.length > 0 && (
          <ul className="record-sheet__suggestions" aria-label={t("Possible matches")}>
            {suggestions.map((book) => (
              <li key={book.key}>
                <span className="record-sheet__suggestion-text">
                  {t("In your library")}: <strong>{book.name}</strong>
                  {book.author ? ` · ${book.author}` : ""}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onChange({ linkedBookKey: book.key })}
                >
                  {t("Link")}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {!linked && libraryBooks.length > 0 && (
          <label className="record-sheet__field record-sheet__field--inline">
            <span>{t("Choose from library")}</span>
            <select
              value=""
              onChange={(e) => e.target.value && onChange({ linkedBookKey: e.target.value })}
            >
              <option value="">{t("Select a book")}</option>
              {[...libraryBooks]
                .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
                .map((book) => (
                  <option key={book.key} value={book.key}>
                    {book.name}
                    {book.author ? ` — ${book.author}` : ""}
                  </option>
                ))}
            </select>
          </label>
        )}

        <ul className="record-sheet__copies">
          {COPY_OPTIONS.map(({ kind, label, hint }) => {
            const on = record.copies.includes(kind);
            return (
              <li key={kind}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={"record-sheet__copy" + (on ? " is-on" : "")}
                  onClick={() => toggleCopy(kind)}
                >
                  <span className={"record-sheet__copy-box copy-kind--" + kind} aria-hidden="true">
                    {on && <Icon name="check" size={14} />}
                  </span>
                  <span className="record-sheet__copy-text">
                    <span className="record-sheet__copy-label">{t(label)}</span>
                    <span className="record-sheet__copy-hint">{t(hint)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <label className="record-sheet__field">
          <span>{t("Where is it?")}</span>
          <input
            type="text"
            value={copyNote}
            placeholder={t("Living room shelf, lent to Sam, Kindle…")}
            onChange={(e) => {
              setCopyNote(e.target.value);
              onChange({ copyNote: e.target.value || undefined });
            }}
          />
        </label>
      </section>

      {record.status === "read" && (
        <section className="record-sheet__section" aria-labelledby={uid + "read"}>
          <h3 id={uid + "read"} className="record-sheet__label">
            {t("Your reading")}
          </h3>
          <div className="record-sheet__row">
            <span className="record-sheet__row-label" id={uid + "rating"}>
              {t("Rating")}
            </span>
            <div
              className="record-sheet__stars"
              role="radiogroup"
              aria-labelledby={uid + "rating"}
              onKeyDown={ratingKeys}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  data-rating={value}
                  aria-checked={record.rating === value}
                  aria-label={t("{{count}} stars", { count: value })}
                  tabIndex={(record.rating || 1) === value ? 0 : -1}
                  className={
                    "record-sheet__star" +
                    ((record.rating || 0) >= value ? " is-on" : "")
                  }
                  onClick={() =>
                    onChange({ rating: record.rating === value ? undefined : value })
                  }
                >
                  <Star filled={(record.rating || 0) >= value} />
                </button>
              ))}
            </div>
          </div>
          <label className="record-sheet__field record-sheet__field--inline">
            <span>{t("Date read")}</span>
            <input
              type="date"
              value={record.dateRead || ""}
              max={today()}
              onChange={(e) => onChange({ dateRead: e.target.value || undefined })}
            />
          </label>
        </section>
      )}

      <section className="record-sheet__section">
        <label className="record-sheet__field">
          <span className="record-sheet__label">{t("Notes")}</span>
          <textarea
            rows={4}
            value={notes}
            placeholder={
              record.status === "want"
                ? t("Who recommended it, why you want to read it…")
                : t("What you thought of it…")
            }
            onChange={(e) => {
              setNotes(e.target.value);
              onChange({ notes: e.target.value || undefined });
            }}
          />
        </label>
      </section>

      {record.id && (
        <footer className="record-sheet__footer">
          <span className="record-sheet__source">{t(SOURCE_LABELS[record.source] || "")}</span>
          {confirmRemove ? (
            <span className="record-sheet__confirm">
              <Button size="sm" variant="quiet" onClick={() => setConfirmRemove(false)}>
                {t("Cancel")}
              </Button>
              <Button size="sm" className="record-sheet__danger" onClick={onRemove}>
                {t("Remove")}
              </Button>
            </span>
          ) : (
            <Button
              size="sm"
              variant="quiet"
              icon="trash"
              onClick={() => setConfirmRemove(true)}
            >
              {t("Remove from list")}
            </Button>
          )}
        </footer>
      )}
    </Sheet>
  );
};

export default RecordSheet;
