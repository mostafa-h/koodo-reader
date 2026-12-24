import { useTranslation } from "react-i18next";
import { useCover } from "../../components/libraryTile/useCover";
import BookCover from "../../components/ui/bookCover";
import type Book from "../../models/Book";
import { ReadingTimeUtil } from "../../utils/core";
import type { ReadBook } from "./useStats";

const Cover = ({ book, author }: { book: Book; author: string }) => {
  const cover = useCover(book);
  if (cover === null) return null;
  return (
    <BookCover
      src={cover}
      title={book.name}
      author={author}
      width="100%"
      shadow={false}
    />
  );
};

/** The most read books, side by side. */
const BestBooks = ({ books }: { books: ReadBook[] }) => {
  const { t } = useTranslation();
  const title = t("Reading Time Leaderboard");
  return (
    <div className="stats-leaderboard-wrapper stats-panel">
      <div className="stats-section-title">{title}</div>
      <div
        className="stats-leaderboard"
        role="group"
        aria-label={title}
        tabIndex={0}
      >
        {books.map(({ book, seconds }, index) => (
          <div key={book.key} className="stats-leaderboard-card">
            <div className="stats-leaderboard-cover">
              <Cover book={book} author={book.author} />
            </div>
            <div className="stats-leaderboard-row">
              <span className="stats-leaderboard-rank">{index + 1}</span>
              <div className="stats-leaderboard-text">
                <div className="stats-leaderboard-name" title={book.name}>
                  {book.name}
                </div>
                <div className="stats-leaderboard-author">
                  {book.author || t("Unknown Author")}
                </div>
                <div className="stats-leaderboard-time">
                  {ReadingTimeUtil.formatDuration(seconds)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BestBooks;
