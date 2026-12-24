import AddCollectionDialog from "../../components/dialogs/addCollectionDialog";
import AddDialog from "../../components/dialogs/addDialog";
import CollectionDetailDialog from "../../components/dialogs/collectionDetailDialog";
import CollectionDialog from "../../components/dialogs/collectionDialog";
import DeleteDialog from "../../components/dialogs/deleteDialog";
import DetailDialog from "../../components/dialogs/detailDialog";
import EditDialog from "../../components/dialogs/editDialog";
import LoadingDialog from "../../components/dialogs/loadingDialog";
import LocalFileDialog from "../../components/dialogs/localFileDialog";
import NoteDialog from "../../components/dialogs/noteDialog";
import SettingDialog from "../../components/dialogs/settingDialog";
import SortBookDialog from "../../components/dialogs/sortBookDialog";
import SortShelfDialog from "../../components/dialogs/sortShelfDialog";
import { useAppStore, type AppState } from "../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../utils/core";

const collectionUtil = new CollectionUtil(ConfigService);

const DissolveDialog = () => {
  const currentBook = useAppStore((s) => s.book.currentBook);
  const handleDissolveDialog = useAppStore((s) => s.handleDissolveDialog);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  return (
    <DeleteDialog
      title="Dissolve collection"
      name={currentBook.name}
      description="The collection will be removed and all books will be kept in your library."
      confirmText="Dissolve"
      successText="Dissolve successful"
      handleClose={() => handleDissolveDialog(false)}
      handleConfirm={() => {
        collectionUtil.dissolveCollection(currentBook.key);
        handleFetchBooks();
      }}
    />
  );
};

const DIALOGS: [(state: AppState) => boolean, React.ComponentType][] = [
  [(s) => s.book.isOpenDeleteDialog, DeleteDialog],
  [(s) => s.book.isOpenDissolveDialog, DissolveDialog],
  [(s) => s.book.isOpenEditDialog, EditDialog],
  [(s) => s.book.isOpenAddDialog, AddDialog],
  [(s) => s.manager.isShowLoading, LoadingDialog],
  [(s) => s.manager.isSortDisplay, SortBookDialog],
  [(s) => s.manager.isDetailDialog, DetailDialog],
  [(s) => s.manager.isShowPopupNote, NoteDialog],
  [(s) => s.manager.isSettingOpen, SettingDialog],
  [(s) => s.backupPage.isOpenLocalFileDialog, LocalFileDialog],
  [(s) => s.backupPage.isOpenSortShelfDialog, SortShelfDialog],
  [(s) => s.collection.isOpenCollectionDetailDialog, CollectionDetailDialog],
  [(s) => s.collection.isOpenCollectionDialog, CollectionDialog],
  [(s) => s.collection.isOpenAddCollectionDialog, AddCollectionDialog],
];

const Slot = ({
  isOpen,
  Dialog,
}: {
  isOpen: (state: AppState) => boolean;
  Dialog: React.ComponentType;
}) => (useAppStore(isOpen) ? <Dialog /> : null);

/** The dialogs of the library, each while its flag in the store is on. */
const Dialogs = () => (
  <>
    {DIALOGS.map(([isOpen, Dialog], index) => (
      <Slot key={index} isOpen={isOpen} Dialog={Dialog} />
    ))}
  </>
);

export default Dialogs;
