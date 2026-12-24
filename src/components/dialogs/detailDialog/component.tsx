import { useNavigate } from "react-router-dom";
import React, { useEffect, useRef, useState } from "react";
import "./detailDialog.css";
import { useAppStore } from "../../../store/useAppStore";
import { useTranslation } from "react-i18next";
import Parser from "html-react-parser";
import CoverUtil from "../../../utils/file/coverUtil";
import BookUtil from "../../../utils/file/bookUtil";
import DatabaseService from "../../../utils/storage/databaseService";
import { ConfigService, ReadingTimeUtil } from "../../../utils/core";
import { formatDateToDay, formatTimestamp } from "../../../utils/format";
import { sanitizeUnsafeHtml } from "../../../utils/ui/sanitize";
import {
  getBookRecordLocation,
  isFavoriteKey,
} from "../../../utils/reader/bookConfigCache";
import copy from "copy-text-to-clipboard";
import toast from "react-hot-toast";
import BookCover from "../../ui/bookCover";
import Button from "../../ui/button";
import IconButton from "../../ui/iconButton";
import ProgressBar from "../../ui/progressBar";
import Icon from "../../ui/icon";

/** Book details: cover, actions, reading stats, description, shelves and file info. */
const DetailDialog = () => {
  const { t } = useTranslation();
  const currentBook = useAppStore((s) => s.book.currentBook);
  const handleDetailDialog = useAppStore((s) => s.handleDetailDialog);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleMode = useAppStore((s) => s.handleMode);
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [cover, setCover] = useState<string | undefined>();
  const [shelfLocation, setShelfLocation] = useState<string[]>([]);
  const [noteCount, setNoteCount] = useState({ notes: 0, highlights: 0 });
  const [isFavorite, setIsFavorite] = useState(() =>
    isFavoriteKey(currentBook.key)
  );
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [exists, url] = await Promise.all([
        CoverUtil.isCoverExist(currentBook),
        CoverUtil.getCover(currentBook),
      ]);
      if (alive) setCover(exists && url ? url : undefined);
      const shelfList = ConfigService.getAllMapConfig("shelfList") || {};
      if (alive)
        setShelfLocation(
          Object.keys(shelfList).filter(
            (shelf) => (shelfList[shelf] || []).indexOf(currentBook.key) > -1
          )
        );
      try {
        const notes = await DatabaseService.getRecordsByBookKey(
          currentBook.key,
          "notes"
        );
        const withText = notes.filter((n) => n.notes && n.notes.trim()).length;
        if (alive)
          setNoteCount({ notes: withText, highlights: notes.length - withText });
      } catch {
        // The counts stay at zero.
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBook.key]);

  const handleClose = () => {
    handleDetailDialog(false);
  };

  // Escape closes the dialog; focus moves into it when it opens.
  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleShelfClick = (shelfTitle: string) => {
    handleDetailDialog(false);
    handleShelf(shelfTitle);
    handleMode("shelf");
    navigate("/manager/shelf", { state: { shelf: shelfTitle } });
  };
  const handleRead = () => {
    handleDetailDialog(false);
    handleReadingBook(currentBook);
    BookUtil.redirectBook(currentBook);
  };
  const toggleFavorite = () => {
    if (isFavorite) {
      ConfigService.deleteListConfig(currentBook.key, "favoriteBooks");
      toast.success(t("Cancellation successful"));
    } else {
      ConfigService.setListConfig(currentBook.key, "favoriteBooks");
      toast.success(t("Addition successful"));
    }
    setIsFavorite(!isFavorite);
    handleFetchBooks();
  };

  const record = getBookRecordLocation(currentBook.key);
  const progress = Math.min(
    1,
    Math.max(0, parseFloat(record?.percentage || "0") || 0)
  );
  const readSeconds =
    (
      new ReadingTimeUtil(ConfigService, {
        registerUnloadHandler: () => () => {},
      }).getBookTotals() as Record<string, number>
    )[currentBook.key] || 0;

  const fileSize = currentBook.size
    ? currentBook.size / 1024 / 1024 > 1
      ? (currentBook.size / 1024 / 1024).toFixed(2) + " MB"
      : Math.round(currentBook.size / 1024) + " KB"
    : "-";
  const infoFields: { label: string; value: string }[] = [
    { label: "Format", value: currentBook.format || "-" },
    { label: "File size", value: fileSize },
    { label: "Publisher", value: currentBook.publisher || "-" },
    {
      label: "Published date",
      value: formatDateToDay(currentBook.published) || "-",
    },
    { label: "Language", value: currentBook.language || "-" },
    { label: "Added on", value: formatTimestamp(parseInt(currentBook.key)) },
    {
      label: "Modified date",
      value: formatDateToDay(currentBook.modified) || "-",
    },
    { label: "Rights", value: currentBook.rights || "-" },
  ].filter((item) => item.value !== "-");
  const metadataFields: { label: string; value: string }[] = [
    { label: "Identifier", value: currentBook.identifier },
    { label: "ISBN", value: currentBook.isbn },
    { label: "Subject", value: currentBook.subject },
    { label: "Layout", value: currentBook.layout },
  ].filter((item) => item.value);

  const description = currentBook.description
    ? Parser(sanitizeUnsafeHtml(currentBook.description))
    : null;
  const descLength = currentBook.description
    ? currentBook.description.replace(/<[^>]+>/g, "").length
    : 0;
  const pct = Math.round(progress * 100);
  const inProgress = pct > 0 && pct < 100;

  const stats: { label: string; value: React.ReactNode }[] = [
    {
      label: t("Progress"),
      value: pct >= 100 ? t("Finished") : pct > 0 ? pct + "%" : t("New"),
    },
    {
      label: t("Time read"),
      value:
        readSeconds >= 60 ? ReadingTimeUtil.formatDuration(readSeconds) : "–",
    },
    { label: t("Notes"), value: noteCount.notes },
    { label: t("Highlights"), value: noteCount.highlights },
  ];

  return (
    <div
      className="detail-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="detail-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <IconButton
          icon="close"
          label={t("Close")}
          className="detail-dialog__close"
          onClick={handleClose}
        />

        <div className="detail-dialog__scroll">
          <header className="detail-dialog__hero">
            <div className="detail-dialog__cover">
              <BookCover
                src={cover}
                title={currentBook.name}
                author={currentBook.author}
                width={168}
              />
            </div>
            <div className="tw:min-w-0 tw:flex tw:flex-col tw:items-start tw:gap-2">
              {currentBook.format && (
                <p className="tw:m-0 tw:text-xs tw:font-semibold tw:uppercase tw:tracking-wider tw:text-accent">
                  {currentBook.format}
                </p>
              )}
              <h2
                id="detail-dialog-title"
                className="tw:m-0 tw:font-display tw:font-normal tw:text-xl tw:text-strong"
              >
                {currentBook.name}
              </h2>
              <p className="tw:m-0 tw:text-md tw:text-muted">
                {currentBook.author || t("Unknown author")}
              </p>
              {inProgress && (
                <ProgressBar
                  value={progress}
                  label={t("Reading progress")}
                  showValue
                  className="tw:w-full tw:max-w-[320px] tw:mt-1"
                />
              )}
              <div className="tw:flex tw:flex-wrap tw:gap-3 tw:mt-3">
                <Button icon="arrow-right" iconPosition="end" onClick={handleRead}>
                  {inProgress ? t("Continue reading") : t("Start reading")}
                </Button>
                <Button
                  variant="secondary"
                  icon="heart"
                  aria-pressed={isFavorite}
                  className={
                    "detail-dialog__fav" + (isFavorite ? " is-on" : "")
                  }
                  onClick={toggleFavorite}
                >
                  {isFavorite ? t("In favorites") : t("Add to favorite")}
                </Button>
              </div>
            </div>
          </header>

          <dl className="detail-dialog__stats">
            {stats.map((s) => (
              <div key={s.label} className="detail-dialog__stat">
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>

          <section className="detail-dialog__section">
            <h3 className="detail-dialog__heading">{t("Description")}</h3>
            {description ? (
              <>
                <div
                  className={
                    "detail-dialog__desc" + (showFullDesc ? " is-open" : "")
                  }
                >
                  {description}
                </div>
                {descLength > 360 && (
                  <button
                    type="button"
                    className="detail-dialog__more"
                    onClick={() => setShowFullDesc(!showFullDesc)}
                    aria-expanded={showFullDesc}
                  >
                    {showFullDesc ? t("Show less") : t("Show more")}
                    <Icon name="chevron-down" size={16} />
                  </button>
                )}
              </>
            ) : (
              <p className="tw:m-0 tw:text-sm tw:text-muted">
                {t("No description")}
              </p>
            )}
          </section>

          {shelfLocation.length > 0 && (
            <section className="detail-dialog__section">
              <h3 className="detail-dialog__heading">{t("Shelves")}</h3>
              <div className="tw:flex tw:flex-wrap tw:gap-2">
                {shelfLocation.map((shelf) => (
                  <button
                    type="button"
                    key={shelf}
                    className="ui-chip"
                    onClick={() => handleShelfClick(shelf)}
                  >
                    <Icon name="shelf" size={14} />
                    {t(shelf)}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="detail-dialog__section">
            <h3 className="detail-dialog__heading">{t("Details")}</h3>
            <dl className="detail-dialog__info">
              {infoFields.map((item) => (
                <div key={item.label}>
                  <dt>{t(item.label)}</dt>
                  <dd title={item.value}>{item.value}</dd>
                </div>
              ))}
              {metadataFields.map((item) => (
                <div key={item.label} className="is-wide">
                  <dt>{t(item.label)}</dt>
                  <dd className="tw:flex tw:items-center tw:gap-1">
                    <span className="tw:truncate" title={item.value}>
                      {item.value}
                    </span>
                    {(item.label === "Identifier" || item.label === "ISBN") && (
                      <IconButton
                        icon="copy"
                        size="sm"
                        label={t("Copy")}
                        onClick={() => {
                          copy(item.value);
                          toast(t("Copying successful"));
                        }}
                      />
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};

export default DetailDialog;
