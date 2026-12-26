import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { ConfigService } from "../../utils/core";
import ConfigUtil from "../../utils/file/configUtil";
import DeleteDialog from "../dialogs/deleteDialog";
import Chip from "../ui/chip";
import Icon from "../ui/icon";
import "./noteTag.css";

interface Props {
  /** The chosen ones. */
  tag: string[];
  handleTag: (tags: string[]) => void;
  /** In the library a chosen tag can be deleted from everywhere. */
  isRemovable?: boolean;
}

/** All tags, to choose some and to add new ones. */
const NoteTag = ({ tag, handleTag, isRemovable }: Props) => {
  const { t } = useTranslation();
  const handleFetchNotes = useAppStore((s) => s.handleFetchNotes);
  const [chosen, setChosen] = useState(tag || []);
  const [all, setAll] = useState<string[]>(() =>
    ConfigService.getAllListConfig("noteTags")
  );
  const [isAdding, setIsAdding] = useState(false);
  const [toDelete, setToDelete] = useState("");
  /** Enter takes the field away, which also counts as leaving it. */
  const isTyping = useRef(false);

  // The note's own tags arrive later; the list may be a new one each time.
  const given = JSON.stringify(tag || []);
  useEffect(() => setChosen(JSON.parse(given)), [given]);

  const choose = (tags: string[]) => {
    setChosen(tags);
    handleTag(tags);
  };
  const toggle = (name: string) =>
    choose(
      chosen.includes(name)
        ? chosen.filter((item) => item !== name)
        : [...chosen, name]
    );

  const closeField = (text = "") => {
    if (!isTyping.current) return;
    isTyping.current = false;
    setIsAdding(false);
    const name = text.trim();
    if (!name || ConfigService.getAllListConfig("noteTags").includes(name))
      return;
    ConfigService.setListConfig(name, "noteTags");
    setAll(ConfigService.getAllListConfig("noteTags"));
  };

  const deleteTag = async (name: string) => {
    await ConfigUtil.deleteTagFromNotes(name);
    ConfigService.deleteListConfig(name, "noteTags");
    setAll(ConfigService.getAllListConfig("noteTags"));
    choose(chosen.filter((item) => item !== name));
    handleFetchNotes();
  };

  return (
    <div className="tag-list" role="group" aria-label={t("Tags")}>
      {isAdding ? (
        <input
          id="newTag"
          className="tag-list-field"
          autoFocus
          data-takes-escape
          aria-label={t("New tag")}
          placeholder={t("New tag")}
          onBlur={(event) => closeField(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") closeField(event.currentTarget.value);
            else if (event.key === "Escape") {
              // Only the field, not what is around it.
              event.preventDefault();
              event.stopPropagation();
              closeField();
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="tag-list-item-new"
          aria-label={t("New tag")}
          title={t("New tag")}
          onClick={() => {
            isTyping.current = true;
            setIsAdding(true);
          }}
        >
          <Icon name="plus" size={16} />
        </button>
      )}
      {[...all, ...chosen.filter((name) => !all.includes(name))].map((name) => {
        const isChosen = chosen.includes(name);
        const active = isChosen ? " active-tag" : "";
        if (!isRemovable)
          return (
            <Chip
              key={name}
              selected={isChosen}
              className={"tag-list-item" + active}
              onClick={() => toggle(name)}
            >
              {name}
            </Chip>
          );
        return (
          <span key={name} className={"tag-list-item is-removable" + active}>
            <Chip selected={isChosen} onClick={() => toggle(name)}>
              {name}
            </Chip>
            {isChosen && (
              <button
                type="button"
                className="delete-digest-button"
                aria-label={`${t("Delete this tag")}: ${name}`}
                title={t("Delete this tag")}
                onClick={() => setToDelete(name)}
              >
                <Icon name="close" size={12} />
              </button>
            )}
          </span>
        );
      })}
      {toDelete && (
        <DeleteDialog
          title="Delete this tag"
          name={toDelete}
          description="The tag is taken off all notes and deleted."
          handleClose={() => setToDelete("")}
          handleConfirm={() => deleteTag(toDelete)}
        />
      )}
    </div>
  );
};

export default NoteTag;
