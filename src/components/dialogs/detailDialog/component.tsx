import copyText from "copy-text-to-clipboard";
import parse from "html-react-parser";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import BookUtil from "../../../utils/file/bookUtil";
import { useDialogKeys } from "../../../utils/hooks/useDialogKeys";
import {
  getBookRecordLocation,
  isFavoriteKey,
} from "../../../utils/reader/bookConfigCache";
import { sanitizeUnsafeHtml } from "../../../utils/ui/sanitize";
import { useCover } from "../../libraryTile/useCover";
import { BookCover, Button, Chip, Icon, IconButton, ProgressBar } from "../../ui";
import { countNotes, getFacts, getTimeRead, type Fact } from "./bookFacts";
import "./detailDialog.css";

/** Longer descriptions are folded. */
const FOLD_FROM = 360;

const Description = ({ html }: { html: string }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { content, isLong } = useMemo(() => {
    const clean = sanitizeUnsafeHtml(html || "");
    const text = new DOMParser().parseFromString(clean, "text/html").body
      .textContent;
    return {
      content: text?.trim() ? parse(clean) : null,
      isLong: (text || "").length > FOLD_FROM,
    };
  }, [html]);

  if (!content) return <p>{t("No description")}</p>;
  return (
    <>
      <div
        className={
          "detail-dialog__desc" + (isOpen || !isLong ? " is-open" : "")
        }
      >
        {content}
      </div>
      {isLong && (
        <button
          type="button"
          className="detail-dialog__more"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? t("Show less") : t("Show more")}
          <Icon name="chevron-down" size={14} />
        </button>
      )}
    </>
  );
};

const FactRow = ({ label, value, isWide, canCopy }: Fact) => {
  const { t } = useTranslation();
  return (
    <div className={isWide ? "is-wide" : undefined}>
      <dt>{t(label)}</dt>
      <dd className={canCopy ? "has-button" : undefined} title={value}>
        <span>{value}</span>
        {canCopy && (
          <Button
            variant="quiet"
            size="sm"
            icon="copy"
            aria-label={`${t("Copy")}: ${t(label)}`}
            onClick={() => {
              copyText(value);
              toast(t("Copying successful"));
            }}
          >
            {t("Copy")}
          </Button>
        )}
      </dd>
    </div>
  );
};

/** Everything about the current book. */
const DetailDialog = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const book = useAppStore((s) => s.book.currentBook);
  const handleDetailDialog = useAppStore((s) => s.handleDetailDialog);
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const isPressed = useRef(false);
  const cover = useCover(book);
  const [isFavorite, setIsFavorite] = useState(isFavoriteKey(book.key));
  const [counts, setCounts] = useState({ notes: 0, highlights: 0 });
  const [timeRead] = useState(() => getTimeRead(book.key));

  const close = () => handleDetailDialog(false);
  useDialogKeys(dialogRef, close);

  useEffect(() => {
    let isGone = false;
    countNotes(book.key).then((found) => {
      if (!isGone) setCounts(found);
    });
    return () => {
      isGone = true;
    };
  }, [book.key]);

  const progress = Number(getBookRecordLocation(book.key)?.percentage) || 0;
  const percent = Math.round(progress * 100);
  const isReading = percent > 0 && percent < 100;
  const shelves = ConfigService.getFromAllMapConfig(book.key, "shelfList");

  const read = () => {
    close();
    useAppStore.getState().handleReadingBook(book);
    BookUtil.redirectBook(book);
  };

  const toggleFavorite = () => {
    if (isFavorite) ConfigService.deleteListConfig(book.key, "favoriteBooks");
    else ConfigService.setListConfig(book.key, "favoriteBooks");
    setIsFavorite(!isFavorite);
    toast.success(
      t(isFavorite ? "Cancellation successful" : "Addition successful")
    );
    useAppStore.getState().handleFetchBooks();
  };

  const openShelf = (shelf: string) => {
    const store = useAppStore.getState();
    close();
    store.handleShelf(shelf);
    store.handleMode("shelf");
    navigate("/manager/shelf", { state: { shelf } });
  };

  const stats: [label: string, value: string | number][] = [
    [
      "Progress",
      percent <= 0
        ? t("New book")
        : percent >= 100
          ? t("Finished book")
          : `${percent}%`,
    ],
    ["Time read", timeRead],
    ["Notes", counts.notes],
    ["Highlights", counts.highlights],
  ];

  return (
    <div
      className="detail-dialog-backdrop"
      // Selecting text and letting go beside the dialog must not close it.
      onMouseDown={(event) => {
        isPressed.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (isPressed.current && event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="detail-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
      >
        <IconButton
          icon="close"
          label={t("Close")}
          className="detail-dialog__close"
          onClick={close}
        />
        <div className="detail-dialog__scroll">
          <div className="detail-dialog__hero">
            <div className="detail-dialog__cover">
              <BookCover
                src={cover || undefined}
                title={book.name}
                author={book.author}
                width="100%"
              />
            </div>
            <div className="detail-dialog__about">
              <span className="detail-dialog__format">
                {book.format?.toUpperCase()}
              </span>
              <h2 id={headingId} className="detail-dialog__name">
                {book.name}
              </h2>
              <p className="detail-dialog__author">
                {book.author || t("Unknown author")}
              </p>
              {isReading && (
                <ProgressBar
                  value={progress}
                  label={t("Reading progress")}
                  showValue
                  className="detail-dialog__progress"
                />
              )}
              <div className="detail-dialog__buttons">
                <Button icon="arrow-right" iconPosition="end" onClick={read}>
                  {isReading ? t("Continue reading") : t("Start reading")}
                </Button>
                <Button
                  variant="secondary"
                  icon="heart"
                  className={
                    "detail-dialog__fav" + (isFavorite ? " is-on" : "")
                  }
                  aria-pressed={isFavorite}
                  onClick={toggleFavorite}
                >
                  {isFavorite ? t("In favorites") : t("Add to favorite")}
                </Button>
              </div>
            </div>
          </div>

          <dl className="detail-dialog__stats">
            {stats.map(([label, value]) => (
              <div key={label} className="detail-dialog__stat">
                <dt>{t(label)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <section className="detail-dialog__section">
            <h3 className="detail-dialog__heading">{t("Description")}</h3>
            <Description html={book.description} />
          </section>

          {shelves.length > 0 && (
            <section className="detail-dialog__section">
              <h3 className="detail-dialog__heading">{t("Shelves")}</h3>
              <div className="detail-dialog__shelves">
                {shelves.map((shelf) => (
                  <Chip
                    key={shelf}
                    aria-pressed={undefined}
                    onClick={() => openShelf(shelf)}
                  >
                    <Icon name="shelf" size={14} />
                    {shelf}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          <section className="detail-dialog__section">
            <h3 className="detail-dialog__heading">{t("Details")}</h3>
            <dl className="detail-dialog__info">
              {getFacts(book).map((fact) => (
                <FactRow key={fact.label} {...fact} />
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};

export default DetailDialog;
