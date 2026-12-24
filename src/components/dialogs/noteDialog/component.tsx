import copyText from "copy-text-to-clipboard";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type Book from "../../../models/Book";
import type Note from "../../../models/Note";
import { normalizeNoteType, type NoteType } from "../../../models/Note";
import { marksFor } from "../../../pages/openReader/textMarks";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService, HighlightUtil } from "../../../utils/core";
import DatabaseService from "../../../utils/storage/databaseService";
import MarkPicker from "../../markPicker";
import NoteContent from "../../noteContent";
import NoteTag from "../../noteTag";
import { Button, IconButton, Modal } from "../../ui";
import DeleteDialog from "../deleteDialog";
import "./noteDialog.css";

const highlightUtil = new HighlightUtil(ConfigService);

const TYPES: [NoteType, string, string][] = [
  ["text", "Plain text", "Write your note here"],
  ["markdown", "MD", "Write in Markdown"],
  ["html", "HTML", "Write in HTML"],
];

/** For the question before deleting: enough to know which one it is. */
const shorten = (text: string) =>
  text.length > 200 ? text.slice(0, 200).trimEnd() + "…" : text;

const close = () => {
  const { handleShowPopupNote, handleNoteKey } = useAppStore.getState();
  handleShowPopupNote(false);
  handleNoteKey("");
};

const readNote = (key: string): Promise<Note | null> =>
  DatabaseService.getRecord(key, "notes");

interface Props {
  note: Note;
  isPdf: boolean;
}

const Editor = ({ note, isPdf }: Props) => {
  const { t } = useTranslation();
  const isHighlight = !note.notes;
  const [notes, setNotes] = useState(note.notes || "");
  const [type, setType] = useState(() => normalizeNoteType(note.type));
  const [tag, setTag] = useState(note.tag || []);
  /** Null while it is the note's own. */
  const [color, setColor] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    field?.setSelectionRange(field.value.length, field.value.length);
  }, []);

  const mark = highlightUtil.getHighlightValue(
    color ?? note.color ?? "background-#FEF3CD"
  );
  const deleteTitle = isHighlight ? "Delete highlight" : "Delete note";
  const hasPreview = type !== "text";

  const save = async () => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSaving(true);
    try {
      // Other things about it can have changed since it was opened.
      const stored = await readNote(note.key);
      if (stored) {
        await DatabaseService.updateRecord(
          { ...stored, notes, type, tag, ...(color && { color }) },
          "notes"
        );
        useAppStore.getState().handleFetchNotes();
      }
      close();
    } catch (error) {
      console.error("A note could not be saved", error);
      toast.error(t("Operation failed"));
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  const saveOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    save();
  };

  return (
    <>
      <Modal
        className={"note-editor-dialog" + (hasPreview ? " is-wide" : "")}
        title={t(isHighlight ? "Highlight" : "Note")}
        size="md"
        closeOnBackdrop={false}
        onClose={close}
        footer={
          <>
            <Button
              variant="quiet"
              icon="trash"
              className="note-editor__delete"
              onClick={() => setIsDeleting(true)}
            >
              {t(deleteTitle)}
            </Button>
            <Button variant="secondary" onClick={close}>
              {t("Cancel")}
            </Button>
            <Button disabled={isSaving} onClick={save}>
              {t("Save")}
            </Button>
          </>
        }
      >
        <div className="note-editor" onKeyDown={saveOnEnter}>
          {note.text && (
            <div className="note-editor__quote">
              <blockquote style={{ borderColor: mark.color }}>
                <span>{note.text}</span>
              </blockquote>
              <IconButton
                icon="copy"
                size="sm"
                label={t("Copy quotes")}
                onClick={() => {
                  copyText(note.text);
                  toast.success(t("Copying successful"));
                }}
              />
            </div>
          )}
          <div
            className="note-editor__types open-reader-segmented"
            role="group"
            aria-label={t("Note type")}
          >
            {TYPES.map(([name, label]) => (
              <button
                key={name}
                type="button"
                aria-pressed={type === name}
                onClick={() => setType(name)}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <div className="note-editor__text">
            <textarea
              ref={fieldRef}
              className="editor-box"
              autoFocus
              aria-label={t("Note")}
              placeholder={t(TYPES.find(([name]) => name === type)![2])}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            {hasPreview && (
              <div
                className="note-editor__preview"
                role="region"
                aria-label={t("Preview")}
                tabIndex={0}
              >
                <NoteContent content={notes} type={type} />
              </div>
            )}
          </div>
          <MarkPicker
            styles={marksFor(isPdf)}
            value={mark}
            onChange={setColor}
          />
          <NoteTag tag={tag} handleTag={setTag} />
        </div>
      </Modal>
      {isDeleting && (
        <DeleteDialog
          title={deleteTitle}
          name={shorten(note.text || note.notes)}
          handleClose={() => setIsDeleting(false)}
          handleConfirm={async () => {
            await DatabaseService.deleteRecord(note.key, "notes");
            useAppStore.getState().handleFetchNotes();
            close();
          }}
        />
      )}
    </>
  );
};

/** Edits a note or a highlight of the library, the one the store names. */
const NoteDialog = () => {
  const { t } = useTranslation();
  const key = useAppStore((s) => s.reader.noteKey);
  const notes = useAppStore((s) => s.reader.notes);
  const highlights = useAppStore((s) => s.reader.highlights);
  const [opened, setOpened] = useState<Props | null>(null);

  // Looked for again when the lists change: a sync can take it away.
  useEffect(() => {
    let isGone = false;
    const open = async () => {
      const note = key ? await readNote(key) : null;
      if (isGone) return;
      if (!note) return close();
      const book: Book | null = await DatabaseService.getRecord(
        note.bookKey,
        "books"
      );
      if (isGone) return;
      const isPdf = book?.format?.toUpperCase() === "PDF";
      setOpened((now) => (now?.note.key === key ? now : { note, isPdf }));
    };
    open().catch((error) => {
      console.error("A note could not be opened", error);
      if (isGone) return;
      toast.error(t("Operation failed"));
      close();
    });
    return () => {
      isGone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, notes, highlights]);

  return opened?.note.key === key ? <Editor key={key} {...opened} /> : null;
};

export default NoteDialog;
