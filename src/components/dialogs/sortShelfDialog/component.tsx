import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ReactSortable } from "react-sortablejs";
import {
  cleanShelfName,
  getShelves,
} from "../../../containers/sidebar/shelves";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { Button, IconButton, Modal } from "../../ui";
import DeleteDialog from "../deleteDialog";
import "./sortShelfDialog.css";

const saveOrder = (shelves: string[]) =>
  ConfigService.setAllListConfig(shelves, "sortedShelfList");

interface RenameProps {
  shelf: string;
  shelves: string[];
  onSave: (name: string) => void;
  onClose: () => void;
}

const RenameField = ({ shelf, shelves, onSave, onClose }: RenameProps) => {
  const { t } = useTranslation();
  const [text, setText] = useState(shelf);

  const save = () => {
    const name = text.trim();
    if (name === shelf) onClose();
    else if (!name) toast(t("Shelf Title is Empty"));
    else if (shelves.includes(name)) toast(t("Duplicate shelf"));
    else onSave(name);
  };

  return (
    <div className="shelf-list__rename ui-field">
      <input
        type="text"
        autoFocus
        aria-label={t("Shelf name")}
        value={text}
        onChange={(event) => setText(cleanShelfName(event.target.value))}
        onKeyDown={confirmOnEnter(save)}
      />
      <Button size="sm" variant="secondary" onClick={onClose}>
        {t("Cancel")}
      </Button>
      <Button size="sm" onClick={save}>
        {t("Save")}
      </Button>
    </div>
  );
};

/** The shelves: their order, their names, and whether they stay. */
const SortShelfDialog = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleSortShelfDialog = useAppStore((s) => s.handleSortShelfDialog);
  const [shelves, setShelves] = useState(getShelves);
  const [renamed, setRenamed] = useState("");
  const [toDelete, setToDelete] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  /** The shelf whose grip gets the focus back. */
  const moved = useRef("");

  useEffect(() => {
    if (!moved.current) return;
    listRef.current
      ?.querySelectorAll<HTMLElement>(".shelf-list__grip")
      [shelves.indexOf(moved.current)]?.focus();
    moved.current = "";
  }, [shelves]);

  const reorder = (next: string[]) => {
    if (next.join("\n") === shelves.join("\n")) return;
    setShelves(next);
    saveOrder(next);
  };

  const step = (shelf: string, by: number) => {
    const at = shelves.indexOf(shelf);
    const to = at + by;
    if (to < 0 || to >= shelves.length) return;
    const next = shelves.filter((item) => item !== shelf);
    next.splice(to, 0, shelf);
    moved.current = shelf;
    reorder(next);
  };

  /** The page of the open shelf follows; without a name it closes. */
  const follow = (old: string, name: string) => {
    const store = useAppStore.getState();
    if (store.sidebar.shelfTitle !== old) return;
    store.handleShelf(name);
    if (store.sidebar.mode !== "shelf") return;
    if (name)
      navigate("/manager/shelf", { replace: true, state: { shelf: name } });
    else navigate("/manager/home", { replace: true });
  };

  const rename = (old: string, name: string) => {
    const books = ConfigService.getMapConfig(old, "shelfList");
    ConfigService.setOneMapConfig(name, books, "shelfList");
    ConfigService.deleteMapConfig(old, "shelfList");
    reorder(shelves.map((shelf) => (shelf === old ? name : shelf)));
    if (ConfigService.getReaderConfig("startupShelf") === old)
      ConfigService.setReaderConfig("startupShelf", name);
    follow(old, name);
    setRenamed("");
    toast.success(t("Renamed successfully"));
  };

  const remove = (shelf: string) => {
    ConfigService.deleteMapConfig(shelf, "shelfList");
    reorder(shelves.filter((item) => item !== shelf));
    follow(shelf, "");
  };

  return (
    <>
      <Modal
        title={t("Manage shelves")}
        onClose={() => handleSortShelfDialog(false)}
        onEscape={renamed ? () => setRenamed("") : undefined}
      >
        {shelves.length ? (
          <div ref={listRef}>
            <p className="ui-modal__muted">{t("Drag a shelf to move it.")}</p>
            <ReactSortable
              className="shelf-list"
              handle=".shelf-list__grip"
              animation={150}
              // Also from a button, and by touch.
              forceFallback
              list={shelves.map((id) => ({ id }))}
              setList={(list) => reorder(list.map(({ id }) => id))}
            >
              {shelves.map((shelf) => (
                <div key={shelf} className="shelf-list__row">
                  <button
                    type="button"
                    className="shelf-list__grip"
                    aria-label={`${t("Move")}: ${shelf}`}
                    onKeyDown={(event) => {
                      const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                      if (!by) return;
                      event.preventDefault();
                      step(shelf, by);
                    }}
                  />
                  {renamed === shelf ? (
                    <RenameField
                      shelf={shelf}
                      shelves={shelves}
                      onSave={(name) => rename(shelf, name)}
                      onClose={() => setRenamed("")}
                    />
                  ) : (
                    <>
                      <span className="shelf-list__name">{shelf}</span>
                      <IconButton
                        icon="edit"
                        size="sm"
                        label={`${t("Rename")}: ${shelf}`}
                        onClick={() => setRenamed(shelf)}
                      />
                      <IconButton
                        icon="trash"
                        size="sm"
                        label={`${t("Delete")}: ${shelf}`}
                        onClick={() => setToDelete(shelf)}
                      />
                    </>
                  )}
                </div>
              ))}
            </ReactSortable>
          </div>
        ) : (
          <p className="ui-modal__muted">{t("No shelves yet")}</p>
        )}
      </Modal>
      {toDelete && (
        <DeleteDialog
          title="Delete this shelf"
          name={toDelete}
          description="The books on it stay in your library."
          handleClose={() => setToDelete("")}
          handleConfirm={() => remove(toDelete)}
        />
      )}
    </>
  );
};

export default SortShelfDialog;
