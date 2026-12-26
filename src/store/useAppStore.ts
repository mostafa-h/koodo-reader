/** What the app's pages share while it runs. Lasting data is in utils/storage. */
import toast from "react-hot-toast";
import { create } from "zustand";
import i18n from "../i18n";
import type Bookmark from "../models/Bookmark";
import type Note from "../models/Note";
import { loadAssistants, type Assistant } from "../utils/ai/assistants";
import { ConfigService } from "../utils/core";
import ConfigUtil from "../utils/file/configUtil";
import DatabaseService from "../utils/storage/databaseService";
import {
  DESCENDING,
  isDeletedKey,
  listLibrary,
  readSortCode,
  type LibraryKey,
  type SortCode,
} from "./librarySort";

interface Slices {
  manager: {
    /** null until they are read. All books and collections but the deleted. */
    books: LibraryKey[] | null;
    deletedBooks: LibraryKey[];
    /** The AI model of Ask AI, or none; null until it is read. */
    assistants: Assistant[] | null;
    searchResults: any[];
    searchKeyword: string;
    isSearch: boolean;
    isSortDisplay: boolean;
    isShowLoading: boolean;
    isShowPopupNote: boolean;
    isSettingOpen: boolean;
    settingMode: string;
    isDetailDialog: boolean;
    isSelectBook: boolean;
    selectedBooks: string[];
    viewMode: string;
    bookSortCode: SortCode;
    noteSortCode: SortCode;
    /** The book whose cover has just changed. */
    refreshBookKey: string;
  };
  book: {
    /** The book or collection that a dialog is about. */
    currentBook: any;
    isReading: boolean;
    isOpenActionDialog: boolean;
    isOpenAddDialog: boolean;
    isOpenEditDialog: boolean;
    isOpenDeleteDialog: boolean;
    isOpenDissolveDialog: boolean;
    isDeleteAllBooksInTrash: boolean;
    importBookFunc: (file: any) => any;
    cloudSyncFunc: () => any;
  };
  reader: {
    notes: Note[];
    highlights: Note[];
    bookmarks: Bookmark[];
    /** The note that is being edited. */
    noteKey: string;
    /** Whether Ask AI is pinned to the right side. */
    isDockedRight: boolean;
  };
  sidebar: {
    /** The page of the library. */
    mode: string;
    shelfTitle: string;
    isCollapsed: boolean;
  };
  backupPage: {
    isOpenImportDialog: boolean;
    isOpenLocalFileDialog: boolean;
    isOpenSortShelfDialog: boolean;
  };
  collection: {
    isOpenCollectionDialog: boolean;
    isOpenAddCollectionDialog: boolean;
    isOpenCollectionDetailDialog: boolean;
    collectionDialogBooks: string[];
    collectionDialogKey: string;
    currentCollectionKey: string;
  };
}

const isSettingOn = (name: string) =>
  ConfigService.getReaderConfig(name) === "yes";

const startValues = (): Slices => ({
  manager: {
    books: null,
    deletedBooks: [],
    assistants: null,
    searchResults: [],
    searchKeyword: "",
    isSearch: false,
    isSortDisplay: false,
    isShowLoading: false,
    isShowPopupNote: false,
    isSettingOpen: false,
    settingMode: "general",
    isDetailDialog: false,
    isSelectBook: false,
    selectedBooks: [],
    viewMode: "card",
    bookSortCode: { sort: 1, order: DESCENDING },
    noteSortCode: { sort: 1, order: DESCENDING },
    refreshBookKey: "",
  },
  book: {
    currentBook: {},
    isReading: false,
    isOpenActionDialog: false,
    isOpenAddDialog: false,
    isOpenEditDialog: false,
    isOpenDeleteDialog: false,
    isOpenDissolveDialog: false,
    isDeleteAllBooksInTrash: true,
    importBookFunc: () => {},
    cloudSyncFunc: () => {},
  },
  reader: {
    notes: [],
    highlights: [],
    bookmarks: [],
    noteKey: "",
    isDockedRight: isSettingOn("isDockedRight"),
  },
  sidebar: {
    mode: "home",
    shelfTitle: "",
    isCollapsed: isSettingOn("isCollapsed"),
  },
  backupPage: {
    isOpenImportDialog: false,
    isOpenLocalFileDialog: false,
    isOpenSortShelfDialog: false,
  },
  collection: {
    isOpenCollectionDialog: false,
    isOpenAddCollectionDialog: false,
    isOpenCollectionDetailDialog: false,
    collectionDialogBooks: [],
    collectionDialogKey: "",
    currentCollectionKey: "",
  },
});

type SliceName = keyof Slices;
type Put = <S extends SliceName>(slice: S, values: Partial<Slices[S]>) => void;

/** The functions that set one field. */
const makeSetters = (put: Put) => {
  const field =
    <S extends SliceName, F extends keyof Slices[S]>(slice: S, name: F) =>
    (value: Slices[S][F]) =>
      put(slice, { [name]: value } as unknown as Partial<Slices[S]>);

  return {
    handleBooks: field("manager", "books"),
    handleDeletedBooks: field("manager", "deletedBooks"),
    handleSearchResults: field("manager", "searchResults"),
    handleSearchKeyword: field("manager", "searchKeyword"),
    handleSearch: field("manager", "isSearch"),
    handleSortDisplay: field("manager", "isSortDisplay"),
    handleLoadingDialog: field("manager", "isShowLoading"),
    handleShowPopupNote: field("manager", "isShowPopupNote"),
    handleSetting: field("manager", "isSettingOpen"),
    handleSettingMode: field("manager", "settingMode"),
    handleDetailDialog: field("manager", "isDetailDialog"),
    handleSelectBook: field("manager", "isSelectBook"),
    handleSelectedBooks: field("manager", "selectedBooks"),
    handleViewMode: field("manager", "viewMode"),
    handleBookSortCode: field("manager", "bookSortCode"),
    handleNoteSortCode: field("manager", "noteSortCode"),
    handleRefreshBookCover: field("manager", "refreshBookKey"),

    handleReadingBook: field("book", "currentBook"),
    handleReadingState: field("book", "isReading"),
    handleActionDialog: field("book", "isOpenActionDialog"),
    handleAddDialog: field("book", "isOpenAddDialog"),
    handleEditDialog: field("book", "isOpenEditDialog"),
    handleDissolveDialog: field("book", "isOpenDissolveDialog"),
    handleImportBookFunc: field("book", "importBookFunc"),
    handleCloudSyncFunc: field("book", "cloudSyncFunc"),

    handleNotes: field("reader", "notes"),
    handleHighlights: field("reader", "highlights"),
    handleBookmarks: field("reader", "bookmarks"),
    handleNoteKey: field("reader", "noteKey"),
    handleDockedRight: field("reader", "isDockedRight"),

    handleMode: field("sidebar", "mode"),
    handleShelf: field("sidebar", "shelfTitle"),
    handleCollapse: field("sidebar", "isCollapsed"),

    handleImportDialog: field("backupPage", "isOpenImportDialog"),
    handleLocalFileDialog: field("backupPage", "isOpenLocalFileDialog"),
    handleSortShelfDialog: field("backupPage", "isOpenSortShelfDialog"),

    handleCollectionDialog: field("collection", "isOpenCollectionDialog"),
    handleAddCollectionDialog: field("collection", "isOpenAddCollectionDialog"),
    handleCollectionDetailDialog: field(
      "collection",
      "isOpenCollectionDetailDialog"
    ),
    handleCollectionDialogBooks: field("collection", "collectionDialogBooks"),
    handleCollectionDialogKey: field("collection", "collectionDialogKey"),
    handleCurrentCollectionKey: field("collection", "currentCollectionKey"),
  };
};

/**
 * Reads something and stores it. When it is read twice at the same time, the
 * answer that was asked for first never replaces the later one.
 */
const latest = <T>(read: () => Promise<T>, store: (value: T) => void) => {
  let asked = 0;
  let stored = 0;
  return async () => {
    const turn = ++asked;
    const value = await read();
    if (turn < stored) return;
    stored = turn;
    store(value);
  };
};

const readNotes = async () => {
  const { sort, order } = readSortCode("noteSortCode");
  const read = async (type: string): Promise<Note[]> =>
    (
      await ConfigUtil.getNotesByBookKeyAndTypeWithSort(
        "",
        type,
        sort === 1 ? "key" : "percentage",
        order === DESCENDING ? "DESC" : "ASC"
      )
    ).filter(({ bookKey }) => !isDeletedKey(bookKey));
  const [notes, highlights] = await Promise.all([
    read("note"),
    read("highlight"),
  ]);
  return { notes, highlights };
};

const readBookmarks = async (): Promise<Bookmark[]> =>
  (await DatabaseService.getAllRecords("bookmarks")).filter(
    ({ bookKey }) => !isDeletedKey(bookKey)
  );

const makeReaders = (put: Put) => {
  const fetchAssistants = latest(loadAssistants, (assistants) =>
    put("manager", { assistants })
  );
  return {
    handleFetchBooks: latest(
      () => listLibrary(readSortCode("bookSortCode")),
      (library) => put("manager", library)
    ),
    handleFetchNotes: latest(readNotes, (notes) => put("reader", notes)),
    handleFetchBookmarks: latest(readBookmarks, (bookmarks) =>
      put("reader", { bookmarks })
    ),
    handleFetchAssistants: async () => {
      try {
        await fetchAssistants();
      } catch (error) {
        console.error("The AI model could not be read", error);
        toast.error(i18n.t("Error happened"), { id: "assistants" });
      }
    },
    handleFetchBookSortCode: () =>
      put("manager", { bookSortCode: readSortCode("bookSortCode") }),
    handleFetchNoteSortCode: () =>
      put("manager", { noteSortCode: readSortCode("noteSortCode") }),
    handleFetchViewMode: () =>
      put("manager", {
        viewMode: ConfigService.getReaderConfig("viewMode") || "card",
      }),
  };
};

export type AppState = Slices &
  ReturnType<typeof makeSetters> &
  ReturnType<typeof makeReaders> & {
    handleDeleteDialog: (
      isOpen: boolean,
      isDeleteAllBooksInTrash?: boolean
    ) => void;
  };

export const useAppStore = create<AppState>((set) => {
  const put: Put = (slice, values) =>
    set((state) => ({ [slice]: { ...state[slice], ...values } }) as any);
  return {
    ...startValues(),
    ...makeSetters(put),
    ...makeReaders(put),
    handleDeleteDialog: (isOpen, isDeleteAllBooksInTrash = true) =>
      put("book", { isOpenDeleteDialog: isOpen, isDeleteAllBooksInTrash }),
  };
});
