import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import {
  deleteForGood,
  moveToTrash,
  takeOffShelf,
} from "../../../utils/storage/removeBooks";
import { Button, Modal } from "../../ui";

const collectionUtil = new CollectionUtil(ConfigService);

interface QuestionProps {
  title: string;
  /** What it is about, as it is. */
  name?: string;
  description: string;
  confirmText?: string;
  onClose: () => void;
  onConfirm: () => void;
}

const Question = ({
  title,
  name,
  description,
  confirmText = "Delete",
  onClose,
  onConfirm,
}: QuestionProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      role="alertdialog"
      title={t(title)}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button className="ui-button--danger" onClick={onConfirm}>
            {t(confirmText)}
          </Button>
        </>
      }
    >
      {name && <p className="ui-modal__subject">{name}</p>}
      <p className="ui-modal__muted">{t(description)}</p>
    </Modal>
  );
};

/** What deleting means on this page, for the current or the selected books. */
const useDeletion = () => {
  const { mode, shelfTitle } = useAppStore((s) => s.sidebar);
  const isWholeTrash = useAppStore((s) => s.book.isDeleteAllBooksInTrash);
  const book = useAppStore((s) => s.book.currentBook);
  const isSelecting = useAppStore((s) => s.manager.isSelectBook);
  const selected = useAppStore((s) => s.manager.selectedBooks);

  if (mode === "trash")
    return isWholeTrash
      ? {
          title: "Delete all books",
          description:
            "This action will remove all the books in recycle bin,together with their notes, bookmarks and digests",
          keys: ConfigService.getAllListConfig("deletedBooks") as string[],
          run: deleteForGood,
        }
      : {
          title: "Delete this book",
          description:
            "This action will permanently delete this book, together with its notes, bookmarks and digests",
          keys: [book.key],
          name: book.name,
          run: deleteForGood,
        };

  const keys = isSelecting ? selected : [book.key];
  const about = { keys, name: book.name, count: isSelecting ? keys.length : 0 };
  if (
    mode === "shelf" &&
    ConfigService.getReaderConfig("isDeleteShelfBook") !== "yes"
  )
    return {
      ...about,
      title: "Delete from shelf",
      description: "This action won't delete the original book",
      run: (keys: string[]) => takeOffShelf(keys, shelfTitle),
    };

  const isCollection = !isSelecting && collectionUtil.isCollection(book.key);
  const title = isCollection
    ? "Delete collection"
    : isSelecting
      ? "Delete these books"
      : "Delete this book";
  if (ConfigService.getReaderConfig("isDisableTrashBin") === "yes")
    return {
      ...about,
      title,
      description: isCollection
        ? "This action will remove this collection, and permanently delete the books inside, together with their notes, bookmarks and digests"
        : "This action will permanently delete the selected books, together with their notes, bookmarks and digests",
      run: deleteForGood,
    };
  return {
    ...about,
    title,
    description: isCollection
      ? "This action will remove this collection, and the books inside will be moved to the recycle bin"
      : "This action will move this book and its the notes, bookmarks and highlights of this book to the recycle bin",
    run: moveToTrash,
  };
};

/** Asks before books are deleted, and deletes them. */
const DeleteBooks = () => {
  const { t } = useTranslation();
  const handleDeleteDialog = useAppStore((s) => s.handleDeleteDialog);
  const { title, description, name, count, keys, run } = {
    name: undefined,
    count: 0,
    ...useDeletion(),
  };
  const close = () => handleDeleteDialog(false);

  const confirm = async () => {
    const store = useAppStore.getState();
    const toastId = { id: "delete-books" };
    const isForGood = run === deleteForGood;
    close();
    store.handleSelectBook(false);
    store.handleSelectedBooks([]);
    store.handleSearch(false);
    if (isForGood) toast.loading(t("Deleting..."), toastId);
    const isComplete = (await run(keys)) !== false;
    store.handleFetchBooks();
    if (isForGood) {
      store.handleFetchBookmarks();
      store.handleFetchNotes();
    }
    if (isComplete) toast.success(t("Deletion successful"), toastId);
    else toast.error(t("Deletion failed"), toastId);
  };

  return (
    <Question
      title={title}
      name={count ? t("Total books", { count }) : name}
      description={description}
      onClose={close}
      onConfirm={confirm}
    />
  );
};

interface Props {
  title?: string;
  name?: string;
  description?: string;
  confirmText?: string;
  successText?: string;
  handleClose?: () => void;
  handleConfirm?: () => void | Promise<void>;
}

/** With a title it asks for others; without, it deletes books. */
const DeleteDialog = ({
  title,
  name,
  description = "",
  confirmText,
  successText = "Deletion successful",
  handleClose = () => {},
  handleConfirm,
}: Props) => {
  const { t } = useTranslation();
  if (!title) return <DeleteBooks />;
  return (
    <Question
      title={title}
      name={name}
      description={description}
      confirmText={confirmText}
      onClose={handleClose}
      onConfirm={async () => {
        handleClose();
        try {
          await handleConfirm?.();
          toast.success(t(successText));
        } catch (error) {
          console.error("Deleting failed", error);
          toast.error(t("Deletion failed"));
        }
      }}
    />
  );
};

export default DeleteDialog;
