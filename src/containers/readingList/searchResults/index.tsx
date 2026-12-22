import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { useAppStore } from "../../../store/useAppStore";
import BookModel from "../../../models/Book";
import BookUtil from "../../../utils/file/bookUtil";
import {
  CatalogBook,
  getCatalogBook,
  removeCatalogBook,
  updateCatalogBook,
} from "../../../utils/catalog/catalogStore";
import { useBookDetails } from "../../home/useHomeData";
import { Availability } from "../copyBadges";
import ReadingCard from "../readingCard";
import RecordSheet from "../recordSheet";
import { useLibraryRecords } from "../useLibraryRecords";
import "../readingList.css";

/** Wishlist and Read books that match a library search. */
const CatalogSearchResults: React.FC<{ records: CatalogBook[] }> = ({
  records,
}) => {
  const { t } = useTranslation();
  const libraryBooks = useAppStore((s) => s.manager.books);
  const deletedBooks = useAppStore((s) => s.manager.deletedBooks);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeKeys = useMemo(() => {
    const deleted = new Set(
      (deletedBooks || []).map((book: BookModel) => book.key)
    );
    return (libraryBooks || [])
      .map((book: BookModel) => book.key)
      .filter((key: string) => key && !deleted.has(key));
  }, [libraryBooks, deletedBooks]);
  const activeBooks = useLibraryRecords(activeKeys);
  const activeSet = useMemo(() => new Set(activeKeys), [activeKeys]);
  const { covers } = useBookDetails(
    records.map((record) => record.linkedBookKey || "").filter(Boolean)
  );

  const selected = selectedId ? getCatalogBook(selectedId) : undefined;
  const close = () => setSelectedId(null);

  return (
    <li className="reading-results">
      <h2 className="reading-results__title">{t("In your reading lists")}</h2>
      <ul className="reading-list__grid">
        {records.map((record) => {
          const linkedKey =
            record.linkedBookKey && activeSet.has(record.linkedBookKey)
              ? record.linkedBookKey
              : undefined;
          return (
            <li key={record.id}>
              <ReadingCard
                title={record.title || ""}
                author={record.author || ""}
                cover={record.cover || (linkedKey && covers[linkedKey])}
                availability={[
                  ...(linkedKey ? (["library"] as Availability[]) : []),
                  ...record.copies,
                ]}
                rating={record.status === "read" ? record.rating : undefined}
                listName={record.status === "read" ? t("Read") : t("Wishlist")}
                onClick={() => setSelectedId(record.id)}
              />
            </li>
          );
        })}
      </ul>
      {selected &&
        // Outside the scrolling list, so the panel covers the whole window.
        createPortal(
          <RecordSheet
            key={selected.id}
            record={selected}
            libraryBooks={activeBooks}
            libraryCovers={covers}
            onChange={(patch) => updateCatalogBook(selected.id, patch)}
            onRemove={() => {
              removeCatalogBook(selected.id);
              close();
              toast(t("Removed from list"));
            }}
            onOpenBook={(book) => {
              close();
              handleReadingBook(book);
              BookUtil.redirectBook(book);
            }}
            onClose={close}
          />,
          document.querySelector(".app-shell") || document.body
        )}
    </li>
  );
};

export default CatalogSearchResults;
