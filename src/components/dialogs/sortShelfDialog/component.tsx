import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import "./sortShelfDialog.css";
import { useAppStore } from "../../../store/useAppStore";
import { ReactSortable } from "react-sortablejs";
import { ConfigService } from "../../../utils/core";
import toast from "react-hot-toast";
import DeleteDialog from "../deleteDialog";
import { Button, IconButton, Modal } from "../../ui";

interface ShelfRow {
  id: string;
  name: string;
}

const readShelves = (): ShelfRow[] =>
  Array.from(
    new Set<string>([
      ...(ConfigService.getAllListConfig("sortedShelfList") || []),
      ...Object.keys(ConfigService.getAllMapConfig("shelfList")),
    ])
  ).map((name) => ({ id: name, name }));

const cleanName = (value: string) => value.replace(/[[\]{}",:/\\|<>*?]/g, "");

const SortShelfDialog = () => {
  const handleSortShelfDialog = useAppStore((s) => s.handleSortShelfDialog);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const openShelf = useAppStore((s) => s.sidebar.shelfTitle);
  const { t } = useTranslation();
  const [shelves, setShelves] = useState<ShelfRow[]>(readShelves);
  const latest = useRef(shelves);
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState("");

  const updateShelves = (next: ShelfRow[]) => {
    latest.current = next;
    setShelves(next);
  };
  const saveOrder = () =>
    ConfigService.setAllListConfig(
      latest.current.map((shelf) => shelf.name),
      "sortedShelfList"
    );

  const startRename = (shelf: string) => {
    setEditing(shelf);
    setName(shelf);
  };
  const stopRename = () => {
    setEditing("");
    setName("");
  };
  const handleRename = () => {
    const nextName = name.trim();
    if (nextName === editing) {
      stopRename();
      return;
    }
    if (!nextName) {
      toast(t("Shelf Title is Empty"));
      return;
    }
    if (shelves.some((shelf) => shelf.name === nextName)) {
      toast(t("Duplicate shelf"));
      return;
    }
    const books = ConfigService.getAllMapConfig("shelfList")[editing] || [];
    updateShelves(
      shelves.map((shelf) =>
        shelf.name === editing ? { ...shelf, name: nextName } : shelf
      )
    );
    saveOrder();
    ConfigService.deleteMapConfig(editing, "shelfList");
    ConfigService.setOneMapConfig(nextName, books, "shelfList");
    if (openShelf === editing) handleShelf(nextName);
    toast.success(t("Renamed successfully"));
    stopRename();
  };
  const handleDelete = () => {
    ConfigService.deleteMapConfig(deleting, "shelfList");
    ConfigService.deleteListConfig(deleting, "sortedShelfList");
    handleShelf("");
    updateShelves(readShelves());
  };

  return (
    <Modal
      title={t("Manage shelves")}
      onClose={() => handleSortShelfDialog(false)}
    >
      {deleting && (
        <DeleteDialog
          name={deleting}
          title="Delete this shelf"
          description="The books on it stay in your library."
          handleClose={() => setDeleting("")}
          handleConfirm={handleDelete}
        />
      )}
      {shelves.length === 0 ? (
        <p className="shelf-list__empty">{t("No shelves yet")}</p>
      ) : (
        <>
          <p className="ui-modal__muted">{t("Drag a shelf to move it.")}</p>
          <ReactSortable
            list={shelves}
            setList={updateShelves}
            className="shelf-list"
            handle=".shelf-list__grip"
            ghostClass="is-moving"
            animation={200}
            scroll={true}
            bubbleScroll={true}
            onEnd={saveOrder}
          >
            {shelves.map((shelf) =>
              editing === shelf.name ? (
                <form
                  key={shelf.id}
                  className="shelf-list__row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    handleRename();
                  }}
                >
                  <span className="ui-field shelf-list__field">
                    <input
                      type="text"
                      value={name}
                      autoFocus
                      aria-label={t("Shelf name")}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => setName(cleanName(event.target.value))}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.stopPropagation();
                          stopRename();
                        }
                      }}
                    />
                  </span>
                  <Button size="sm" variant="quiet" onClick={stopRename}>
                    {t("Cancel")}
                  </Button>
                  <Button size="sm" type="submit">
                    {t("Save")}
                  </Button>
                </form>
              ) : (
                <div key={shelf.id} className="shelf-list__row">
                  <span className="shelf-list__grip" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                      {[4, 8, 12].map((y) =>
                        [5.5, 10.5].map((x) => (
                          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />
                        ))
                      )}
                    </svg>
                  </span>
                  <span className="shelf-list__name">{t(shelf.name)}</span>
                  <IconButton
                    icon="edit"
                    size="sm"
                    label={t("Rename") + ": " + shelf.name}
                    onClick={() => startRename(shelf.name)}
                  />
                  <IconButton
                    icon="trash"
                    size="sm"
                    label={t("Delete") + ": " + shelf.name}
                    onClick={() => setDeleting(shelf.name)}
                  />
                </div>
              )
            )}
          </ReactSortable>
        </>
      )}
    </Modal>
  );
};

export default SortShelfDialog;
