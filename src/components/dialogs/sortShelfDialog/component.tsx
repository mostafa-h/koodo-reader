import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { ReactSortable } from "react-sortablejs";
import { cleanShelfName, getShelves } from "../../../containers/sidebar/shelves";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { Button, IconButton, Modal } from "../../ui";
import DeleteDialog from "../deleteDialog";
import "./sortShelfDialog.css";

interface NameFieldProps {
  shelf: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

const NameField = ({ shelf, onCancel, onSave }: NameFieldProps) => {
  const { t } = useTranslation();
  const [name, setName] = useState(shelf);
  const save = () => onSave(name.trim());
  return (
    <>
      <div className="ui-field shelf-list__field">
        <input
          type="text"
          autoFocus
          aria-label={t("Shelf name")}
          value={name}
          onChange={(event) => setName(cleanShelfName(event.target.value))}
          onKeyDown={confirmOnEnter(save)}
        />
      </div>
      <Button variant="quiet" size="sm" onClick={onCancel}>
        {t("Cancel")}
      </Button>
      <Button size="sm" onClick={save}>
        {t("Save")}
      </Button>
    </>
  );
};

const isOpenShelf = (shelf: string) =>
  useAppStore.getState().sidebar.shelfTitle === shelf;

/** Moves, renames and deletes shelves. */
const ManageShelves = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const [shelves, setShelves] = useState(getShelves);
  const [renaming, setRenaming] = useState("");
  const [deleting, setDeleting] = useState("");
  // Its button takes the focus back from the field.
  const [renamed, setRenamed] = useState("");
  const textRef = useRef<HTMLParagraphElement>(null);

  // A deleted shelf takes the button with the focus along.
  useEffect(() => {
    if (document.activeElement === document.body)
      textRef.current?.closest<HTMLElement>("[role=dialog]")?.focus();
  }, [shelves]);

  const close = () => {
    const store = useAppStore.getState();
    store.handleSortShelfDialog(false);
    // Pages that show shelves, or hide what is on them, follow the books.
    store.handleFetchBooks();
  };

  const saveOrder = (order: string[]) => {
    ConfigService.setAllListConfig(order, "sortedShelfList");
    setShelves(order);
  };

  const moveByKey = (event: KeyboardEvent<HTMLElement>, from: number) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const to = from + step;
    if (to < 0 || to >= shelves.length) return;
    const order = [...shelves];
    [order[from], order[to]] = [order[to], order[from]];
    const grip = event.currentTarget;
    // Its row may be taken out and put back, which loses the focus.
    flushSync(() => saveOrder(order));
    grip.focus();
  };

  const stopRenaming = (shelf = renaming) => {
    setRenaming("");
    setRenamed(shelf);
  };

  const rename = (name: string) => {
    if (name === renaming) {
      stopRenaming();
      return;
    }
    if (!name) {
      toast(t("Shelf Title is Empty"));
      return;
    }
    const all = getShelves();
    if (all.includes(name)) {
      toast(t("Duplicate shelf"));
      return;
    }
    const books = ConfigService.getMapConfig(renaming, "shelfList");
    ConfigService.setOneMapConfig(name, books, "shelfList");
    ConfigService.deleteMapConfig(renaming, "shelfList");
    saveOrder(all.map((shelf) => (shelf === renaming ? name : shelf)));
    if (ConfigService.getReaderConfig("startupShelf") === renaming)
      ConfigService.setReaderConfig("startupShelf", name);
    // The store follows the address (usePage.ts).
    if (isOpenShelf(renaming))
      navigate(pathname, { replace: true, state: { ...state, shelf: name } });
    stopRenaming(name);
    toast.success(t("Renamed successfully"));
  };

  const remove = () => {
    ConfigService.deleteMapConfig(deleting, "shelfList");
    saveOrder(getShelves().filter((shelf) => shelf !== deleting));
    if (isOpenShelf(deleting)) navigate("/manager/home", { replace: true });
  };

  return (
    <>
      <Modal
        title={t("Manage shelves")}
        onClose={close}
        onEscape={renaming ? () => stopRenaming() : undefined}
        closeOnBackdrop={!renaming}
      >
        <p ref={textRef} className="ui-modal__muted">
          {t(shelves.length ? "Drag a shelf to move it." : "No shelves yet")}
        </p>
        {shelves.length > 0 && (
          <ReactSortable
            className="shelf-list"
            list={shelves.map((id) => ({ id }))}
            // Also called when a row is only picked up.
            setList={(list) => {
              const order = list.map(({ id }) => id);
              if (order.join("/") !== shelves.join("/")) saveOrder(order);
            }}
            handle=".shelf-list__grip"
            ghostClass="is-moving"
            animation={150}
            // Browsers don't drag buttons by themselves.
            forceFallback
          >
            {shelves.map((shelf, index) => (
              <div key={shelf} className="shelf-list__row">
                {shelf === renaming ? (
                  <NameField
                    shelf={shelf}
                    onCancel={() => stopRenaming()}
                    onSave={rename}
                  />
                ) : (
                  <>
                    <IconButton
                      icon="grip"
                      size="sm"
                      className="shelf-list__grip"
                      label={`${t("Move")}: ${shelf}`}
                      onKeyDown={(event) => moveByKey(event, index)}
                    />
                    <span className="shelf-list__name">{shelf}</span>
                    <IconButton
                      icon="edit"
                      size="sm"
                      label={`${t("Rename")}: ${shelf}`}
                      autoFocus={shelf === renamed && !renaming}
                      onClick={() => setRenaming(shelf)}
                    />
                    <IconButton
                      icon="trash"
                      size="sm"
                      label={`${t("Delete")}: ${shelf}`}
                      onClick={() => setDeleting(shelf)}
                    />
                  </>
                )}
              </div>
            ))}
          </ReactSortable>
        )}
      </Modal>
      {deleting && (
        <DeleteDialog
          title="Delete this shelf"
          name={deleting}
          description="The books on it stay in your library."
          handleClose={() => setDeleting("")}
          handleConfirm={remove}
        />
      )}
    </>
  );
};

export default ManageShelves;
