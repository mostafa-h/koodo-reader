import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  cleanShelfName,
  getShelves,
} from "../../../containers/sidebar/shelves";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { takeOffShelf } from "../../../utils/storage/removeBooks";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { Button, Modal } from "../../ui";

/** Puts the current or the selected books on a shelf. */
const AddDialog = () => {
  const { t } = useTranslation();
  const { mode, shelfTitle } = useAppStore((s) => s.sidebar);
  const handleAddDialog = useAppStore((s) => s.handleAddDialog);
  const [shelves] = useState(getShelves);
  const [action, setAction] = useState("copy");
  /** Empty for a new one. */
  const [shelf, setShelf] = useState("");
  const [name, setName] = useState("");
  const close = () => handleAddDialog(false);

  const add = () => {
    const store = useAppStore.getState();
    const { isSelectBook, selectedBooks } = store.manager;
    const keys = isSelectBook ? selectedBooks : [store.book.currentBook.key];
    const target = shelf || name.trim();
    if (!target) {
      toast(t("Shelf Title is Empty"));
      return;
    }
    if (!shelf && shelves.includes(target)) {
      toast(t("Duplicate shelf"));
      return;
    }
    if (
      keys.length === 1 &&
      ConfigService.getMapConfig(target, "shelfList").includes(keys[0])
    ) {
      toast(t("Duplicate book"));
      return;
    }
    if (!shelf) ConfigService.setListConfig(target, "sortedShelfList");
    if (mode === "shelf" && action === "move" && target !== shelfTitle)
      takeOffShelf(keys, shelfTitle);
    keys.forEach((key) => ConfigService.setMapConfig(target, key, "shelfList"));
    store.handleSelectBook(false);
    store.handleSelectedBooks([]);
    close();
    toast.success(t("Addition successful"));
    store.handleFetchBooks();
  };

  return (
    <Modal
      title={t("Add to shelf")}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t("Cancel")}
          </Button>
          <Button onClick={add}>{t("Add")}</Button>
        </>
      }
    >
      <div className="ui-form">
        {mode === "shelf" && (
          <label className="ui-field">
            <span>{t("Action")}</span>
            <select
              value={action}
              onChange={(event) => setAction(event.target.value)}
            >
              <option value="copy">{t("Copy to")}</option>
              <option value="move">{t("Move to")}</option>
            </select>
          </label>
        )}
        <label className="ui-field">
          <span>{t("Shelf")}</span>
          <select
            value={shelf}
            onChange={(event) => setShelf(event.target.value)}
          >
            <option value="">{t("New shelf")}</option>
            {shelves.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
        </label>
        {!shelf && (
          <label className="ui-field">
            <span>{t("Shelf name")}</span>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(event) => setName(cleanShelfName(event.target.value))}
              onKeyDown={confirmOnEnter(add)}
            />
          </label>
        )}
      </div>
    </Modal>
  );
};

export default AddDialog;
