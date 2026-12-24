import { useEffect } from "react";
import { useAppStore } from "../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../utils/core";
import BookUtil from "../../utils/file/bookUtil";
import { LocalFileManager } from "../../utils/file/localFile";
import DatabaseService from "../../utils/storage/databaseService";
import { upgradeConfig } from "../../utils/storage/upgradeConfig";
import { confirmBrowserStorageWarningAsync } from "../../utils/ui/dialogs";

const collectionUtil = new CollectionUtil(ConfigService);

/** Asks where the library is, if that isn't known or can't be opened. */
const checkLibraryPlace = async () => {
  const { handleLocalFileDialog } = useAppStore.getState();
  const usesFolder = ConfigService.getItem("isUseLocal");
  const canUseFolder = LocalFileManager.isSupported();
  if (!usesFolder && canUseFolder) {
    handleLocalFileDialog(true);
  } else if (usesFolder === "yes") {
    const folder = await LocalFileManager.getPermissionStatus();
    if (!folder.directoryName || folder.needsReauthorization || !folder.hasAccess)
      handleLocalFileDialog(true);
  } else if (!canUseFolder) {
    await confirmBrowserStorageWarningAsync();
  }
};

/** Once, and not when the app was started with a book's address. */
let mayOpenLastBook = !/^#\/(?!manager\/)[^/]+\/./.test(window.location.hash);

const openLastBook = async () => {
  const key = ConfigService.getAllListConfig("recentBooks")[0];
  if (!key) return;
  const {
    handleReadingBook,
    handleCurrentCollectionKey,
    handleCollectionDetailDialog,
  } = useAppStore.getState();
  const collection =
    collectionUtil.getCollection(key) ||
    collectionUtil.getActiveCollectionByBook(key);
  if (collection) {
    handleReadingBook(collectionUtil.getCollectionAsBook(collection));
    handleCurrentCollectionKey(collection.key);
    handleCollectionDetailDialog(true);
    return;
  }
  const book = await DatabaseService.getRecord(key, "books");
  if (!book) return;
  handleReadingBook(book);
  BookUtil.redirectBook(book);
};

/** What happens once when the library opens. */
export const useLibraryStart = (sync: () => void) => {
  useEffect(() => {
    const mayOpen = mayOpenLastBook;
    mayOpenLastBook = false;
    (async () => {
      await upgradeConfig();
      await checkLibraryPlace();
      sync();
      if (
        mayOpen &&
        ConfigService.getReaderConfig("isOpenBook") === "yes"
      )
        await openLastBook();
    })().catch((error) => console.error("The start went wrong", error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};
