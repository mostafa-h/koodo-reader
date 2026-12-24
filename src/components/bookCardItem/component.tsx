import type { CSSProperties } from "react";
import type Book from "../../models/Book";
import BookTile from "../libraryTile/bookTile";

interface Props {
  book: Book;
  cardScale: number;
}

/** A book as a card by itself, outside a list. */
const BookCardItem = ({ book, cardScale }: Props) => (
  <div style={{ "--card-scale": cardScale } as CSSProperties}>
    <BookTile book={book} view="card" />
  </div>
);

export default BookCardItem;
