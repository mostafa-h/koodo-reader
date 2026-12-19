import React from "react";
import BookCover from "../bookCover";
import ProgressBar from "../progressBar";
import "./bookCard.css";

export interface BookCardProps {
  title: string;
  author?: string;
  cover?: string;
  /** 0 to 1; shows a thin progress bar when given. */
  progress?: number;
  /** Cover width in px. */
  width?: number;
  onOpen?: () => void;
  progressLabel?: string;
}

/**
 * Cover with title and author underneath. Covers of different shapes share
 * the same bottom line, so rows stay tidy without cropping anything.
 */
const BookCard: React.FC<BookCardProps> = ({
  title,
  author,
  cover,
  progress,
  width = 132,
  onOpen,
  progressLabel = "Reading progress",
}) => (
  <div className="ui-book-card" style={{ width }}>
    <button
      type="button"
      className="ui-book-card__hit"
      onClick={onOpen}
      aria-label={title + (author ? ", " + author : "")}
    >
      <span
        className="ui-book-card__cover-box"
        style={
          {
            "--card-w": width + "px",
            "--card-h": Math.round(width * 1.5) + "px",
          } as React.CSSProperties
        }
      >
        <BookCover src={cover} title={title} author={author} />
      </span>
    </button>
    <div className="ui-book-card__meta">
      <div className="ui-book-card__title" title={title}>
        {title}
      </div>
      {author && <div className="ui-book-card__author">{author}</div>}
      {progress !== undefined && (
        <ProgressBar value={progress} label={progressLabel} size="thin" showValue />
      )}
    </div>
  </div>
);

export default BookCard;
