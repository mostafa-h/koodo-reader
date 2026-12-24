import { create } from "zustand";
import BookModel from "../models/Book";
import { loadAssistants, type Assistant } from "../utils/ai/assistants";
import NoteModel from "../models/Note";
import BookmarkModel from "../models/Bookmark";
import Note from "../models/Note";
import Bookmark from "../models/Bookmark";
import { ConfigService, CollectionUtil } from "../utils/core";
import DatabaseService from "../utils/storage/databaseService";
import BookUtil from "../utils/file/bookUtil";
import ConfigUtil from "../utils/file/configUtil";
import { getCollectionPercentageNumber } from "../utils/reader/bookConfigCache";
import toast from "react-hot-toast";

const collectionUtil = new CollectionUtil(ConfigService);

const parseSortCode = (value: string | undefined) => {
  try {
    const parsed = JSON.parse(value || '{"sort":1,"order":2}');
    if (parsed && typeof parsed === "object") return parsed;
  } catch (error) {
    console.error("Invalid sort config", error);
  }
  return { sort: 1, order: 2 };
};

const initialManager = {
  books: null as unknown as BookModel[],
  /** Null until loaded. */
  assistants: null as Assistant[] | null,
  deletedBooks: [] as BookModel[],
  searchResults: [] as number[],
  isSearch: false,
  searchKeyword: "",
  isShowPopupNote: false,
  isSettingOpen: false,
  viewMode: "card",
  isSortDisplay: false,
  isShowLoading: false,
  isDetailDialog: false,
  bookSortCode: { sort: 1, order: 2 },
  noteSortCode: { sort: 1, order: 2 },
  isSelectBook: false,
  refreshBookKey: "",
  settingMode: "general",
  selectedBooks: [] as string[],
};

const initialBook = {
  isOpenEditDialog: false,
  isOpenDeleteDialog: false,
  isDeleteAllBooksInTrash: true,
  isOpenDissolveDialog: false,
  isOpenAddDialog: false,
  isOpenActionDialog: false,
  isReading: false,
  currentBook: {} as BookModel,
  importBookFunc: (() => {}) as unknown as (file: any) => Promise<void>,
  cloudSyncFunc: (() => {}) as unknown as (userInfo?: any) => Promise<void>,
};

const initialReader = {
  bookmarks: [] as BookmarkModel[],
  notes: [] as NoteModel[],
  highlights: [] as NoteModel[],
  noteKey: "",
  isDockedRight: ConfigService.getReaderConfig("isDockedRight") === "yes",
};

const initialSidebar = {
  mode: "home",
  shelfTitle: "",
  isCollapsed: ConfigService.getReaderConfig("isCollapsed") === "yes",
};

const initialBackupPage = {
  isOpenLocalFileDialog: false,
  isOpenImportDialog: false,
  isOpenSortShelfDialog: false,
};

const initialCollection = {
  isOpenCollectionDialog: false,
  collectionDialogBooks: [] as string[],
  collectionDialogKey: "",
  isOpenCollectionDetailDialog: false,
  isOpenAddCollectionDialog: false,
  currentCollectionKey: "",
};

export type stateType = {
  manager: typeof initialManager;
  book: typeof initialBook;
  reader: typeof initialReader;
  sidebar: typeof initialSidebar;
  backupPage: typeof initialBackupPage;
  collection: typeof initialCollection;
};

export type AppActionName =
  | "handleActionDialog"
  | "handleAddCollectionDialog"
  | "handleAddDialog"
  | "handleBookSortCode"
  | "handleBookmarks"
  | "handleBooks"
  | "handleCloudSyncFunc"
  | "handleCollapse"
  | "handleCollectionDetailDialog"
  | "handleCollectionDialog"
  | "handleCollectionDialogBooks"
  | "handleCollectionDialogKey"
  | "handleCurrentCollectionKey"
  | "handleDeleteDialog"
  | "handleDeletedBooks"
  | "handleDetailDialog"
  | "handleDissolveDialog"
  | "handleDockedRight"
  | "handleEditDialog"
  | "handleFetchBookSortCode"
  | "handleFetchBookmarks"
  | "handleFetchBooks"
  | "handleFetchNoteSortCode"
  | "handleFetchNotes"
  | "handleFetchAssistants"
  | "handleFetchViewMode"
  | "handleHighlights"
  | "handleImportBookFunc"
  | "handleImportDialog"
  | "handleLoadingDialog"
  | "handleLocalFileDialog"
  | "handleMode"
  | "handleNoteKey"
  | "handleNoteSortCode"
  | "handleNotes"
  | "handleReadingBook"
  | "handleReadingState"
  | "handleRefreshBookCover"
  | "handleSearch"
  | "handleSearchResults"
  | "handleSearchKeyword"
  | "handleSelectBook"
  | "handleSelectedBooks"
  | "handleSetting"
  | "handleSettingMode"
  | "handleShelf"
  | "handleShowPopupNote"
  | "handleSortDisplay"
  | "handleSortShelfDialog"
  | "handleViewMode";

export type AppState = stateType & {
  [K in AppActionName]: (...args: any[]) => any;
};

export const useAppStore = create<AppState>()((set, get) => {
  const setManager = (patch: Partial<typeof initialManager>) =>
    set((s) => ({ manager: { ...s.manager, ...patch } }));
  const setBook = (patch: Partial<typeof initialBook>) =>
    set((s) => ({ book: { ...s.book, ...patch } }));
  const setReader = (patch: Partial<typeof initialReader>) =>
    set((s) => ({ reader: { ...s.reader, ...patch } }));
  const setSidebar = (patch: Partial<typeof initialSidebar>) =>
    set((s) => ({ sidebar: { ...s.sidebar, ...patch } }));
  const setBackupPage = (patch: Partial<typeof initialBackupPage>) =>
    set((s) => ({ backupPage: { ...s.backupPage, ...patch } }));
  const setCollection = (patch: Partial<typeof initialCollection>) =>
    set((s) => ({ collection: { ...s.collection, ...patch } }));

  return {
    manager: initialManager,
    book: initialBook,
    reader: initialReader,
    sidebar: initialSidebar,
    backupPage: initialBackupPage,
    collection: initialCollection,

    // manager
    handleBooks: (books: BookModel[]) => setManager({ books }),
    handleDeletedBooks: (deletedBooks: BookModel[]) =>
      setManager({ deletedBooks }),
    handleSearch: (isSearch: boolean) => setManager({ isSearch }),
    handleRefreshBookCover: (key: string) =>
      setManager({ refreshBookKey: key }),
    handleDetailDialog: (isDetailDialog: boolean) =>
      setManager({ isDetailDialog }),
    handleSetting: (isSettingOpen: boolean) => setManager({ isSettingOpen }),
    handleSettingMode: (settingMode: string) => setManager({ settingMode }),
    handleShowPopupNote: (isShowPopupNote: boolean) =>
      setManager({ isShowPopupNote }),
    handleViewMode: (mode: string) => setManager({ viewMode: mode }),
    handleSortDisplay: (isSortDisplay: boolean) =>
      setManager({ isSortDisplay }),
    handleLoadingDialog: (isShowLoading: boolean) =>
      setManager({ isShowLoading }),
    handleSelectBook: (isSelectBook: boolean) => setManager({ isSelectBook }),
    handleSelectedBooks: (selectedBooks: string[]) =>
      setManager({ selectedBooks }),
    handleBookSortCode: (bookSortCode: { sort: number; order: number }) =>
      setManager({ bookSortCode }),
    handleNoteSortCode: (noteSortCode: { sort: number; order: number }) =>
      setManager({ noteSortCode }),
    handleSearchKeyword: (searchKeyword: string) =>
      setManager({ searchKeyword }),
    handleSearchResults: (searchResults: number[]) =>
      setManager({ searchResults }),
    handleFetchBooks: async () => {
      let bookSortCode = parseSortCode(
        ConfigService.getReaderConfig("bookSortCode")
      );
      let sortField = "key";
      switch (bookSortCode.sort) {
        case 1:
          sortField = "recentRead";
          break;
        case 2:
          sortField = "name";
          break;
        case 3:
          sortField = "key";
          break;
        case 4:
          sortField = "readingTime";
          break;
        case 5:
          sortField = "author";
          break;
        case 6:
          sortField = "percentage";
          break;
        case 7:
          sortField = "size";
          break;
      }
      let orderField = "ASC";
      if (bookSortCode.order === 2) {
        orderField = "DESC";
      }
      let collectionKeys = collectionUtil.getCollectionKeys();
      let collectionList = collectionUtil.getCollectionList();
      let localeCompareName = (a: string, b: string) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
      let bookList: { key: string }[] = [];
      if (sortField === "recentRead") {
        let allBookKeys = await DatabaseService.getAllRecordKeys("books");
        let allKeys = [...allBookKeys, ...collectionKeys];
        let recentBookLKeys =
          ConfigService.getAllListConfig("recentBooks") || [];
        let sortedKeys = [
          ...recentBookLKeys.filter((key) => allKeys.includes(key)),
          ...allKeys.filter((key) => !recentBookLKeys.includes(key)),
        ];
        if (bookSortCode.order === 1) {
          sortedKeys = sortedKeys.reverse();
        }
        sortedKeys = sortedKeys;
        bookList = sortedKeys.map((key: string) => {
          return { key };
        });
      } else if (sortField === "readingTime") {
        let allBookKeys = await DatabaseService.getAllRecordKeys("books");
        let durationObj = ConfigService.getAllObjectConfig("readingTime");
        var sortable: any[] = [];
        for (let obj in durationObj) {
          sortable.push([obj, durationObj[obj]]);
        }
        sortable.sort(function (a, b) {
          return a[1] - b[1];
        });
        let recentBookLKeys = Object.keys(durationObj) || [];
        let sortedKeys = [
          ...recentBookLKeys.filter((key) => allBookKeys.includes(key)),
          ...allBookKeys.filter((key) => !recentBookLKeys.includes(key)),
        ];
        if (bookSortCode.order === 1) {
          sortedKeys = sortedKeys.reverse();
        }
        let sortedCollections = [...collectionList].sort((a, b) => {
          return localeCompareName(a.name, b.name);
        });
        bookList = [
          ...sortedKeys,
          ...sortedCollections.map((item) => item.key),
        ].map((key: string) => {
          return { key };
        });
      } else if (sortField === "percentage") {
        let allBookKeys = await DatabaseService.getAllRecordKeys("books");
        let locationObj = ConfigService.getAllObjectConfig("recordLocation");
        var sortable: any[] = [];
        for (let obj in locationObj) {
          sortable.push([obj, locationObj[obj].percentage || 0]);
        }
        collectionList.forEach((collection) => {
          sortable.push([
            collection.key,
            getCollectionPercentageNumber(collection),
          ]);
        });
        sortable.sort(function (a, b) {
          return b[1] - a[1];
        });
        let recentBookLKeys = sortable.map((item) => item[0]) || [];
        let sortedKeys = [
          ...recentBookLKeys.filter(
            (key) => allBookKeys.includes(key) || collectionKeys.includes(key)
          ),
          ...allBookKeys.filter((key) => !recentBookLKeys.includes(key)),
        ];
        if (bookSortCode.order === 1) {
          sortedKeys = sortedKeys.reverse();
        }
        sortedKeys = sortedKeys;
        bookList = sortedKeys.map((key: string) => {
          return { key };
        });
      } else if (sortField === "name") {
        let bookKeys = (await BookUtil.getBookKeysWithSort("name", "ASC")).map(
          (item: any) => item.key
        );
        let nameMap = await BookUtil.getBookNamesMapByKeys(bookKeys);
        let nameItems = bookKeys.map((key: string) => {
          return { key, name: nameMap[key] || "" };
        });
        collectionList.forEach((collection) => {
          nameItems.push({ key: collection.key, name: collection.name });
        });
        nameItems.sort((a, b) => {
          return localeCompareName(a.name, b.name);
        });
        if (orderField === "DESC") {
          nameItems = nameItems.reverse();
        }
        bookList = nameItems.map((item) => {
          return { key: item.key };
        });
      } else if (sortField === "key") {
        let bookKeys = (await BookUtil.getBookKeysWithSort("key", "ASC")).map(
          (item: any) => item.key
        );
        let allKeys = [...bookKeys, ...collectionKeys];
        allKeys.sort((a, b) => {
          return Number(a) - Number(b);
        });
        if (orderField === "DESC") {
          allKeys = allKeys.reverse();
        }
        bookList = allKeys.map((key: string) => {
          return { key };
        });
      } else {
        let sortedBookList = await BookUtil.getBookKeysWithSort(
          sortField,
          orderField
        );
        let sortedCollections = [...collectionList].sort((a, b) => {
          return localeCompareName(a.name, b.name);
        });
        bookList = [
          ...sortedBookList,
          ...sortedCollections.map((item) => {
            return { key: item.key };
          }),
        ];
      }

      let deletedBookKeys = ConfigService.getAllListConfig("deletedBooks");
      let books = bookList.filter(
        (item: { key: string }) => !deletedBookKeys.includes(item.key)
      );
      get().handleBooks(books as BookModel[]);
      get().handleDeletedBooks(
        deletedBookKeys.map((key) => ({ key })) as BookModel[]
      );
    },

    handleFetchAssistants: async () => {
      try {
        setManager({ assistants: await loadAssistants() });
      } catch (error) {
        console.error(error);
        toast.error(error instanceof Error ? error.message : String(error));
      }
    },
    handleFetchBookSortCode: () => {
      get().handleBookSortCode(
        parseSortCode(ConfigService.getReaderConfig("bookSortCode"))
      );
    },
    handleFetchNoteSortCode: () => {
      get().handleNoteSortCode(
        parseSortCode(ConfigService.getReaderConfig("noteSortCode"))
      );
    },
    handleFetchViewMode: () => {
      let viewMode = ConfigService.getReaderConfig("viewMode") || "card";
      get().handleViewMode(viewMode);
    },

    // book
    handleEditDialog: (mode: boolean) => setBook({ isOpenEditDialog: mode }),
    handleDeleteDialog: (
      mode: boolean,
      isDeleteAllBooksInTrash: boolean = true
    ) => setBook({ isOpenDeleteDialog: mode, isDeleteAllBooksInTrash }),
    handleDissolveDialog: (mode: boolean) =>
      setBook({ isOpenDissolveDialog: mode }),
    handleAddDialog: (mode: boolean) => setBook({ isOpenAddDialog: mode }),
    handleImportBookFunc: (importBookFunc: () => void) =>
      setBook({ importBookFunc: importBookFunc as any }),
    handleCloudSyncFunc: (cloudSyncFunc: (userInfo?: any) => Promise<void>) =>
      setBook({ cloudSyncFunc }),
    handleActionDialog: (mode: boolean) =>
      setBook({ isOpenActionDialog: mode }),
    handleReadingState: (state: boolean) => setBook({ isReading: state }),
    handleReadingBook: (book: BookModel) => setBook({ currentBook: book }),

    // reader
    handleNotes: (notes: NoteModel[]) => setReader({ notes }),
    handleHighlights: (highlights: NoteModel[]) => setReader({ highlights }),
    handleBookmarks: (bookmarks: BookmarkModel[]) => setReader({ bookmarks }),
    handleNoteKey: (key: string) => setReader({ noteKey: key }),
    handleDockedRight: (isDockedRight: boolean) => setReader({ isDockedRight }),
    handleFetchNotes: async () => {
      let noteSortCode = parseSortCode(
        ConfigService.getReaderConfig("noteSortCode")
      );
      let sortField = noteSortCode.sort === 1 ? "key" : "percentage";
      let sortOrder = noteSortCode.order === 1 ? "ASC" : "DESC";

      let notes: Note[] = await ConfigUtil.getNotesByBookKeyAndTypeWithSort(
        "",
        "note",
        sortField,
        sortOrder
      );
      let highlights: Note[] =
        await ConfigUtil.getNotesByBookKeyAndTypeWithSort(
          "",
          "highlight",
          sortField,
          sortOrder
        );
      let deletedBookKeys = ConfigService.getAllListConfig("deletedBooks");
      notes = notes.filter((note) => !deletedBookKeys.includes(note.bookKey));
      highlights = highlights.filter(
        (highlight) => !deletedBookKeys.includes(highlight.bookKey)
      );
      get().handleHighlights(highlights);
      get().handleNotes(notes);
    },
    handleFetchBookmarks: () => {
      DatabaseService.getAllRecords("bookmarks").then(
        (bookmarks: Bookmark[]) => {
          let deletedBookKeys = ConfigService.getAllListConfig("deletedBooks");
          bookmarks = bookmarks.filter(
            (bookmark) => !deletedBookKeys.includes(bookmark.bookKey)
          );
          get().handleBookmarks(bookmarks);
        }
      );
    },

    // sidebar
    handleShelf: (shelfTitle: string) => setSidebar({ shelfTitle }),
    handleCollapse: (isCollapsed: boolean) => setSidebar({ isCollapsed }),
    handleMode: (mode: string) => setSidebar({ mode }),

    // backupPage
    handleLocalFileDialog: (isOpen: boolean) =>
      setBackupPage({ isOpenLocalFileDialog: isOpen }),
    handleImportDialog: (mode: boolean) =>
      setBackupPage({ isOpenImportDialog: mode }),
    handleSortShelfDialog: (isOpen: boolean) =>
      setBackupPage({ isOpenSortShelfDialog: isOpen }),

    // collection
    handleCollectionDialog: (isOpen: boolean) =>
      setCollection({ isOpenCollectionDialog: isOpen }),
    handleCollectionDialogBooks: (bookKeys: string[]) =>
      setCollection({ collectionDialogBooks: bookKeys }),
    handleCollectionDialogKey: (key: string) =>
      setCollection({ collectionDialogKey: key }),
    handleCollectionDetailDialog: (isOpen: boolean) =>
      setCollection({ isOpenCollectionDetailDialog: isOpen }),
    handleAddCollectionDialog: (isOpen: boolean) =>
      setCollection({ isOpenAddCollectionDialog: isOpen }),
    handleCurrentCollectionKey: (key: string) =>
      setCollection({ currentCollectionKey: key }),
  };
});
