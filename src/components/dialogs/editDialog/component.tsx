import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type Book from "../../../models/Book";
import { useAppStore } from "../../../store/useAppStore";
import { downloadCover, saveBookCover } from "../../../utils/catalog/bookCovers";
import CoverUtil from "../../../utils/file/coverUtil";
import { formatDateToDay } from "../../../utils/format";
import DatabaseService from "../../../utils/storage/databaseService";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { useCover } from "../../libraryTile/useCover";
import { BookCover, Button, Modal } from "../../ui";
import MetadataDialog, { type FoundDetails } from "../metadataDialog";
import { applyFound } from "./applyFound";
import "./editDialog.css";

const FIELDS = {
  name: "Book name",
  author: "Author",
  publisher: "Publisher",
  description: "Description",
  published: "Published date",
  isbn: "ISBN",
  language: "Language",
  subject: "Subject",
  modified: "Modified date",
  identifier: "Identifier",
  rights: "Rights",
  layout: "Layout",
};
type Name = keyof typeof FIELDS;
type Values = Record<Name, string>;

const BESIDE_COVER: Name[] = ["name", "author", "publisher"];
const IN_PAIRS: Name[] = [
  "published",
  "isbn",
  "language",
  "subject",
  "modified",
  "identifier",
  "rights",
  "layout",
];

const readValues = (book: Book): Values => {
  const values = {} as Values;
  for (const name of Object.keys(FIELDS) as Name[]) {
    const isDate = name === "published" || name === "modified";
    const value = String(book[name] ?? "");
    values[name] = isDate ? formatDateToDay(value) : value;
  }
  return values;
};

const EditDialog = () => {
  const { t } = useTranslation();
  const book = useAppStore((s) => s.book.currentBook);
  const handleEditDialog = useAppStore((s) => s.handleEditDialog);
  const cover = useCover(book);
  const fileRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState(() => readValues(book));
  /** A data URL, or an address on the web. */
  const [newCover, setNewCover] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const close = () => handleEditDialog(false);

  const chooseCover = async (file?: File) => {
    if (file) setNewCover(await CoverUtil.blobToBase64(file));
  };

  const apply = (found: FoundDetails) => {
    setValues((old) => applyFound(old, found));
    if (found.cover) setNewCover(found.cover);
  };

  const loadNewCover = async (): Promise<string> => {
    if (!/^https?:/i.test(newCover)) return newCover;
    try {
      return await downloadCover(newCover);
    } catch (error) {
      console.error("A cover could not be downloaded", error);
      toast.error(t("Couldn't download the cover. The rest was saved."));
      return "";
    }
  };

  const save = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const store = useAppStore.getState();
      const picture = await loadNewCover();
      // A copy: the book in the store is still shown.
      const next: Book = { ...book, ...values };
      if (picture) {
        await saveBookCover(next, picture);
        store.handleRefreshBookCover(book.key);
      } else await DatabaseService.updateRecord(next, "books");
      close();
      store.handleFetchBooks();
      toast.success(t("Edition successful"));
    } catch (error) {
      console.error("The book could not be saved", error);
      toast.error(t("Operation failed"));
      setIsSaving(false);
    }
  };

  const field = (name: Name) => {
    const props = {
      name,
      value: values[name],
      onChange: (event: { target: { value: string } }) => {
        const { value } = event.target;
        setValues((old) => ({ ...old, [name]: value }));
      },
    };
    return (
      <label key={name} className="ui-field">
        <span>{t(FIELDS[name])}</span>
        {name === "description" ? (
          <textarea rows={4} {...props} />
        ) : (
          <input type="text" onKeyDown={confirmOnEnter(save)} {...props} />
        )}
      </label>
    );
  };

  return (
    <>
      <Modal
        title={t("Edit book")}
        size="md"
        closeOnBackdrop={false}
        onClose={close}
        headerAction={
          <Button
            variant="secondary"
            size="sm"
            icon="search"
            onClick={() => setIsSearching(true)}
          >
            {t("Get metadata")}
          </Button>
        }
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              {t("Cancel")}
            </Button>
            <Button disabled={isSaving} onClick={save}>
              {t("Save")}
            </Button>
          </>
        }
      >
        <div className="ui-form">
          <div className="edit-dialog__top">
            <div className="edit-dialog__cover">
              <BookCover
                src={newCover || cover || undefined}
                title={values.name}
                author={values.author}
                width={112}
              />
              <Button
                variant="quiet"
                size="sm"
                onClick={() => fileRef.current?.click()}
              >
                {t("Change cover")}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  chooseCover(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>
            <div className="ui-form">{BESIDE_COVER.map(field)}</div>
          </div>
          {field("description")}
          <div className="ui-form__row edit-dialog__pairs">
            {IN_PAIRS.map(field)}
          </div>
        </div>
      </Modal>
      {isSearching && (
        <MetadataDialog
          name={values.name}
          author={values.author}
          onApply={apply}
          onClose={() => setIsSearching(false)}
        />
      )}
    </>
  );
};

export default EditDialog;
