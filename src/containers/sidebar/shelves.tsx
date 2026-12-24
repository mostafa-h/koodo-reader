import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import Icon from "../../components/ui/icon";
import { useAppStore } from "../../store/useAppStore";
import { CollectionUtil, ConfigService } from "../../utils/core";

const collectionUtil = new CollectionUtil(ConfigService);

/** What was typed, without the characters a shelf's name can't have. */
export const cleanShelfName = (name: string): string =>
  name.replace(/[[\]{}",:/\\|<>*?]/g, "");

/** Names of the shelves: the sorted ones, then those only in the map. */
export const getShelves = (): string[] => [
  ...new Set([
    ...ConfigService.getAllListConfig("sortedShelfList"),
    ...Object.keys(ConfigService.getAllMapConfig("shelfList")),
  ]),
];

/** Books of a shelf that are in the library. */
export const countShelfBooks = (shelf: string, library: Set<string>): number =>
  ConfigService.getMapConfig(shelf, "shelfList").filter(
    (key) => library.has(key) && !collectionUtil.isDeletedKey(key)
  ).length;

const NewShelf = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");

  const create = () => {
    const shelf = name.trim();
    if (!shelf) {
      toast.error(t("Shelf Title is Empty"));
      onClose();
      return;
    }
    if (getShelves().includes(shelf)) {
      toast.error(t("Duplicate shelf"));
      return;
    }
    ConfigService.setListConfig(shelf, "sortedShelfList");
    ConfigService.setOneMapConfig(shelf, [], "shelfList");
    toast.success(t("Created successfully"));
    onClose();
  };

  return (
    <div className="app-nav__new-shelf">
      <input
        id="sidebar-new-shelf"
        type="text"
        autoFocus
        aria-label={t("New shelf")}
        placeholder={t("New shelf")}
        value={name}
        onChange={(event) => setName(cleanShelfName(event.target.value))}
        onBlur={(event) => {
          // The button beside it says what is wrong with an empty name.
          const isInside = event.currentTarget.parentElement!.contains(
            event.relatedTarget
          );
          if (!name.trim() && !isInside) onClose();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") create();
          else if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
        }}
      />
      <button type="button" aria-label={t("Confirm")} onClick={create}>
        <Icon name="check" size={16} />
      </button>
    </div>
  );
};

interface TitleProps {
  isOpen: boolean;
  onToggle: () => void;
  /** A shelf was made. */
  onChange: () => void;
}

/** The title of the shelves: folds them, adds one, opens their dialog. */
export const ShelfTitle = ({ isOpen, onToggle, onChange }: TitleProps) => {
  const { t } = useTranslation();
  const handleSortShelfDialog = useAppStore((s) => s.handleSortShelfDialog);
  const [isAdding, setIsAdding] = useState(false);
  return (
    <>
      <div className="app-nav__group-title">
        <button
          type="button"
          className="app-nav__fold"
          aria-expanded={isOpen}
          onClick={onToggle}
        >
          {t("Shelf")}
          <Icon name="chevron-down" size={12} />
        </button>
        <button
          type="button"
          className="app-nav__tool"
          aria-label={t("New shelf")}
          title={t("New shelf")}
          onClick={() => setIsAdding(true)}
        >
          <Icon name="plus" size={16} />
        </button>
        <button
          type="button"
          className="app-nav__tool"
          aria-label={t("Manage shelf")}
          title={t("Manage shelf")}
          onClick={() => handleSortShelfDialog(true)}
        >
          <Icon name="edit" size={14} />
        </button>
      </div>
      {isAdding && (
        <NewShelf
          onClose={() => {
            setIsAdding(false);
            onChange();
          }}
        />
      )}
    </>
  );
};
