import { useTranslation } from "react-i18next";
import React, { useEffect, useRef, useState } from "react";
import "./editDialog.css";
import { BookCover, Button, Modal } from "../../ui";
import { useAppStore } from "../../../store/useAppStore";
import toast from "react-hot-toast";
import DatabaseService from "../../../utils/storage/databaseService";
import CoverUtil from "../../../utils/file/coverUtil";
import MetadataDialog from "../metadataDialog";
import { MetadataResult } from "../metadataDialog/types";
import { applyFound } from "./applyFound";
import { downloadCover, saveBookCover } from "../../../utils/catalog/bookCovers";
import {
  formatDateToDay,
  trimSpecialCharacters,
} from "../../../utils/common";

const FIELDS = [
  "name",
  "author",
  "publisher",
  "published",
  "modified",
  "identifier",
  "language",
  "subject",
  "rights",
  "isbn",
  "layout",
  "description",
] as const;
type Field = (typeof FIELDS)[number];

const isDate = (field: Field) => field === "published" || field === "modified";

const EditDialog = () => {
  const currentBook = useAppStore((s) => s.book.currentBook);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleEditDialog = useAppStore((s) => s.handleEditDialog);
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const handleRefreshBookCover = useAppStore((s) => s.handleRefreshBookCover);
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<Field, string>>(() => {
    const initial = {} as Record<Field, string>;
    for (const field of FIELDS) {
      const value = String((currentBook as any)[field] || "");
      initial[field] = isDate(field) ? formatDateToDay(value) : value;
    }
    return initial;
  });
  const [coverPreview, setCoverPreview] = useState("");
  // A picked file (data URL) or an address from Open Library.
  const [newCover, setNewCover] = useState("");
  const [isMetadataOpen, setMetadataOpen] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    CoverUtil.getCover(currentBook).then((cover) => {
      if (cover) setCoverPreview((shown) => shown || cover);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setValue = (field: Field, value: string) =>
    setValues((prev) => ({ ...prev, [field]: value }));

  const handleApplyMetadata = (metadata: MetadataResult) => {
    setValues((prev) => applyFound(prev, metadata));
    if (metadata.cover) {
      setNewCover(metadata.cover);
      setCoverPreview(metadata.cover);
    }
  };

  const handleCancel = () => {
    handleEditDialog(false);
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    CoverUtil.blobToBase64(file).then((cover) => {
      setNewCover(cover);
      setCoverPreview(cover);
    });
  };

  const handleComfirm = async () => {
    setSaving(true);
    let cover = "";
    if (newCover) {
      try {
        cover = newCover.startsWith("data:")
          ? newCover
          : await downloadCover(newCover);
      } catch (error) {
        console.error("Could not download the cover", error);
        toast.error(t("Couldn't download the cover. The rest was saved."));
      }
    }
    Object.assign(currentBook, values);
    if (cover) {
      await saveBookCover(currentBook, cover);
      handleRefreshBookCover(currentBook.key);
    } else {
      await DatabaseService.updateRecord(currentBook, "books");
    }
    handleEditDialog(false);
    handleFetchBooks();
    toast.success(t("Edition successful"));
    handleActionDialog(false);
  };

  const field = (name: Field, label: string) => (
    <label className="ui-field">
      <span>{t(label)}</span>
      <input
        type="text"
        name={name}
        value={values[name]}
        onChange={(event) => setValue(name, event.target.value)}
      />
    </label>
  );

  return (
    <Modal
      title={t("Edit book")}
      size="md"
      closeOnBackdrop={false}
      onClose={handleCancel}
      headerAction={
        <Button
          size="sm"
          variant="secondary"
          icon="search"
          onClick={() => setMetadataOpen(true)}
        >
          {t("Get metadata")}
        </Button>
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleCancel}>
            {t("Cancel")}
          </Button>
          <Button onClick={handleComfirm} disabled={isSaving}>
            {t("Save")}
          </Button>
        </>
      }
    >
      {isMetadataOpen && (
        <MetadataDialog
          currentBookName={trimSpecialCharacters(values.name)}
          currentBookAuthor={values.author}
          handleMetadataDialog={setMetadataOpen}
          handleApplyMetadata={handleApplyMetadata}
        />
      )}
      <div className="ui-form">
        <div className="edit-book__top">
          <div className="edit-book__cover">
            <BookCover
              src={coverPreview}
              title={values.name}
              author={values.author}
              width={112}
            />
            <Button
              size="sm"
              variant="quiet"
              onClick={() => coverInputRef.current?.click()}
            >
              {t("Change cover")}
            </Button>
            <input
              type="file"
              accept="image/*"
              ref={coverInputRef}
              hidden
              onChange={handleCoverSelect}
            />
          </div>
          <div className="ui-form">
            {field("name", "Book name")}
            {field("author", "Author")}
            {field("publisher", "Publisher")}
          </div>
        </div>
        <label className="ui-field">
          <span>{t("Description")}</span>
          <textarea
            name="description"
            rows={4}
            value={values.description}
            onChange={(event) => setValue("description", event.target.value)}
          />
        </label>
        <div className="ui-form__row">
          {field("published", "Published date")}
          {field("isbn", "ISBN")}
        </div>
        <div className="ui-form__row">
          {field("language", "Language")}
          {field("subject", "Subject")}
        </div>
        <div className="ui-form__row">
          {field("modified", "Modified date")}
          {field("identifier", "Identifier")}
        </div>
        <div className="ui-form__row">
          {field("rights", "Rights")}
          {field("layout", "Layout")}
        </div>
      </div>
    </Modal>
  );
};

export default EditDialog;
