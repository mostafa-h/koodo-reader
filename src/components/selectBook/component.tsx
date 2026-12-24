import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { libraryCoverJobs } from "../../utils/catalog/bookCovers";
import { CollectionUtil, ConfigService } from "../../utils/core";
import BookUtil from "../../utils/file/bookUtil";
import { filterNonCollectionKeys } from "../../utils/reader/bookDrag";
import CoversDialog from "../dialogs/coversDialog";
import Button from "../ui/button";
import type { IconName } from "../ui/icon";
import { exportFrom } from "./exports";
import MoreMenu from "./moreMenu";
import "./selectBook.css";

const collectionUtil = new CollectionUtil(ConfigService);

/** What can be done with the chosen books. `listed`: everything in the list. */
const SelectBook = ({ listed }: { listed: string[] }) => {
  const { t } = useTranslation();
  const selectedBooks = useAppStore((s) => s.manager.selectedBooks);
  const handleSelectBook = useAppStore((s) => s.handleSelectBook);
  const handleSelectedBooks = useAppStore((s) => s.handleSelectedBooks);
  const handleAddDialog = useAppStore((s) => s.handleAddDialog);
  const handleDeleteDialog = useAppStore((s) => s.handleDeleteDialog);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleCollectionDialogBooks = useAppStore(
    (s) => s.handleCollectionDialogBooks
  );
  const handleAddCollectionDialog = useAppStore(
    (s) => s.handleAddCollectionDialog
  );
  const [coversFor, setCoversFor] = useState<string[] | null>(null);

  const books = filterNonCollectionKeys(selectedBooks);
  const chosen = new Set(selectedBooks);
  const isAllChosen =
    listed.length > 0 && listed.every((key) => chosen.has(key));

  const finish = () => {
    handleSelectBook(false);
    handleSelectedBooks([]);
  };

  const addToFavorite = () => {
    [...selectedBooks]
      .reverse()
      .forEach((key) => ConfigService.setListConfig(key, "favoriteBooks"));
    toast.success(t("Add successful"));
    finish();
  };

  const addToCollection = () => {
    if (!books.length) {
      toast(t("Nothing to add"));
      return;
    }
    handleCollectionDialogBooks(books);
    handleAddCollectionDialog(true);
  };

  const getCovers = async () => {
    if (!books.length) {
      toast(t("Select some books first"));
      return;
    }
    const jobs = await libraryCoverJobs(books);
    if (jobs.every((job) => job.hasCover)) toast(t("Nothing to add"));
    else setCoversFor(books);
  };

  const deleteCache = async () => {
    if (!books.length) {
      toast(t("Nothing to delete"));
      return;
    }
    for (const key of books) await BookUtil.deleteBook("cache-" + key, "zip");
    toast.success(t("Deletion successful"));
    finish();
  };

  const action = (
    label: string,
    icon: IconName,
    onClick: () => void,
    className?: string
  ) => (
    <Button
      variant="quiet"
      size="sm"
      icon={icon}
      className={className}
      onClick={onClick}
    >
      {t(label)}
    </Button>
  );

  return (
    <>
      <div
        className="booklist-manage-container"
        role="toolbar"
        aria-label={t("{{count}} selected", { count: selectedBooks.length })}
      >
        {action("Cancel", "close", finish)}
        {action("Add to favorite", "heart", addToFavorite)}
        {action("Add to shelf", "shelf", () => handleAddDialog(true))}
        {action("Add to collection", "layers", addToCollection)}
        {action("Get covers", "image", getCovers)}
        {action("Delete", "trash", () => handleDeleteDialog(true), "is-danger")}
        {!selectedBooks.some((key) => collectionUtil.isCollection(key)) && (
          <MoreMenu
            onExport={async (kind, format) => {
              if (await exportFrom(kind, selectedBooks, format)) finish();
            }}
            onDeleteCache={deleteCache}
          />
        )}
        {isAllChosen
          ? action("Deselect all", "minus", () => handleSelectedBooks([]))
          : action("Select all", "check", () => handleSelectedBooks(listed))}
      </div>
      {coversFor && (
        <CoversDialog
          loadJobs={() => libraryCoverJobs(coversFor)}
          onChanged={handleFetchBooks}
          onClose={() => setCoversFor(null)}
        />
      )}
    </>
  );
};

export default SelectBook;
