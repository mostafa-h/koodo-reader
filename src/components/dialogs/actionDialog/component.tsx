import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../../utils/core";
import {
  exportFrom,
  NOTE_FORMATS,
  WORD_FORMATS,
  type ExportKind,
} from "../../../utils/file/exportFrom";
import {
  isCollectionFavorite,
  isFavoriteKey,
  isTopKey,
} from "../../../utils/reader/bookConfigCache";
import { Menu, type MenuEntry } from "../../ui";
import {
  addToList,
  deleteCache,
  exportBook,
  exportCover,
  markAs,
  removeFromList,
  restoreFromTrash,
} from "./bookActions";

const collectionUtil = new CollectionUtil(ConfigService);

interface Props {
  left: number;
  top: number;
}

/** The menu of the current book, which can be a collection. */
const ActionDialog = ({ left, top }: Props) => {
  const { t } = useTranslation();
  const book = useAppStore((s) => s.book.currentBook);
  const isInTrash = useAppStore((s) => s.sidebar.mode === "trash");
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const { key } = book;
  const collection = collectionUtil.getCollection(key);

  /** Dialogs are about the book that is being read. */
  const openDialog = (show: (store: ReturnType<typeof useAppStore.getState>) => void) => () => {
    const store = useAppStore.getState();
    store.handleReadingBook(book);
    show(store);
  };

  const exportAs = (
    label: string,
    kind: ExportKind,
    formats: typeof NOTE_FORMATS
  ): MenuEntry => ({
    label: t(label),
    entries: formats.map(([format, name]) => ({
      label: name,
      onSelect: () => exportFrom(kind, [key], format),
    })),
  });

  const getEntries = (): MenuEntry[] => {
    const isFavorite = collection
      ? isCollectionFavorite(collection)
      : isFavoriteKey(key);
    const isPinned = isTopKey(key);
    return [
      {
        label: t(isFavorite ? "Remove from favorite" : "Add to favorite"),
        icon: "heart",
        onSelect: () =>
          (isFavorite ? removeFromList : addToList)(key, "favoriteBooks"),
      },
      {
        label: t("Add to shelf"),
        icon: "shelf",
        onSelect: openDialog((store) => store.handleAddDialog(true)),
      },
      ...(collection
        ? []
        : [
            {
              label: t("Add to collection"),
              icon: "layers" as const,
              onSelect: openDialog((store) =>
                store.handleAddCollectionDialog(true)
              ),
            },
          ]),
      {
        label: t("Multiple selection"),
        icon: "check",
        onSelect: () => {
          const store = useAppStore.getState();
          store.handleSelectBook(true);
          store.handleSelectedBooks([key]);
        },
      },
      {
        label: t(isPinned ? "Unpin from top" : "Pin to top"),
        icon: "pin",
        onSelect: () =>
          (isPinned ? removeFromList : addToList)(key, "topBooks"),
      },
      {
        label: t(collection ? "Delete collection" : "Delete"),
        icon: "trash",
        onSelect: openDialog((store) => store.handleDeleteDialog(true)),
      },
      {
        label: t("Edit"),
        icon: "edit",
        onSelect: openDialog((store) => {
          if (collection) {
            store.handleCollectionDialogKey(key);
            store.handleCollectionDialog(true);
          } else store.handleEditDialog(true);
        }),
      },
      {
        label: t("Mark as"),
        icon: "open-book",
        entries: [
          {
            label: t("Mark as finished"),
            onSelect: () => markAs(key, true),
          },
          { label: t("Mark as unread"), onSelect: () => markAs(key, false) },
        ],
      },
      {
        label: t("Details"),
        icon: "info",
        onSelect: openDialog((store) => {
          if (collection) {
            store.handleCurrentCollectionKey(key);
            store.handleCollectionDetailDialog(true);
          } else store.handleDetailDialog(true);
        }),
      },
      collection
        ? {
            label: t("Dissolve collection"),
            icon: "minus",
            onSelect: openDialog((store) => {
              if (collectionUtil.isCollection(key))
                store.handleDissolveDialog(true);
            }),
          }
        : {
            label: t("More actions"),
            icon: "more",
            entries: [
              { label: t("Export books"), onSelect: () => exportBook(key) },
              { label: t("Export cover"), onSelect: () => exportCover(key) },
              exportAs("Export notes", "notes", NOTE_FORMATS),
              exportAs("Export highlights", "highlights", NOTE_FORMATS),
              exportAs("Export dictionary history", "words", WORD_FORMATS),
              {
                label: t("Delete pre-cache"),
                onSelect: () => deleteCache(key),
              },
            ],
          },
    ];
  };

  const getTrashEntries = (): MenuEntry[] => [
    {
      label: t("Restore"),
      icon: "undo",
      onSelect: () => restoreFromTrash(key),
    },
    {
      label: t("Delete"),
      icon: "trash",
      onSelect: openDialog((store) => store.handleDeleteDialog(true, false)),
    },
  ];

  return (
    <Menu
      className="action-dialog-container"
      label={book.name}
      entries={isInTrash ? getTrashEntries() : getEntries()}
      style={{ left, top }}
      onClose={() => handleActionDialog(false)}
    />
  );
};

export default ActionDialog;
