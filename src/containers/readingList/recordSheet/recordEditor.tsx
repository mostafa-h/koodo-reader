import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import KeptCover from "../../../components/keptCover";
import { BookCover, Button } from "../../../components/ui";
import type { CatalogBook } from "../../../utils/catalog/catalogStore";
import {
  RecordForm,
  recordPatch,
  recordToForm,
} from "../../../utils/catalog/recordForm";
import { searchOpenLibrary } from "../../../utils/catalog/openLibrary";
import type { RecordLike } from "./component";

interface Props {
  record: RecordLike;
  libraryCover?: string;
  isLinked: boolean;
  onSave: (patch: Partial<CatalogBook>) => void;
  onCancel: () => void;
}

/** Changes what a Wishlist or Read entry says about its book. */
const RecordEditor: React.FC<Props> = ({
  record,
  libraryCover,
  isLinked,
  onSave,
  onCancel,
}) => {
  const { t } = useTranslation();
  const [form, setForm] = useState<RecordForm>(() => recordToForm(record));
  const [covers, setCovers] = useState<string[] | null>(null);
  const [lookup, setLookup] = useState<"" | "busy" | "failed">("");
  const [titleError, setTitleError] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    titleRef.current?.focus();
    return () => {
      isOpen.current = false;
    };
  }, []);

  const set = (key: keyof RecordForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const findCovers = async () => {
    setLookup("busy");
    setCovers(null);
    try {
      const found = await searchOpenLibrary(
        `${form.title} ${form.author}`,
        20
      );
      if (!isOpen.current) return;
      const urls = found.map((result) => result.cover || "").filter(Boolean);
      setCovers(Array.from(new Set(urls)).slice(0, 8));
      setLookup("");
    } catch {
      if (isOpen.current) setLookup("failed");
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setTitleError(true);
      titleRef.current?.focus();
      return;
    }
    onSave(recordPatch(form));
  };

  const field = (
    key: keyof RecordForm,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <label className="ui-field">
      <span>{t(label)}</span>
      <input
        type="text"
        name={key}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        {...props}
      />
    </label>
  );

  return (
    <form className="ui-form record-editor" onSubmit={save} noValidate>
      <div className="record-editor__cover">
        <KeptCover
          src={form.cover || libraryCover}
          title={form.title}
          author={form.author}
          width={96}
        />
        <div className="record-editor__cover-actions">
          <Button
            size="sm"
            variant="secondary"
            icon="search"
            disabled={lookup === "busy" || !form.title.trim()}
            onClick={findCovers}
          >
            {t("Find a cover")}
          </Button>
          {form.cover && (
            <Button size="sm" variant="quiet" onClick={() => set("cover", "")}>
              {t("Remove cover")}
            </Button>
          )}
        </div>
      </div>
      <div aria-live="polite">
        {lookup === "busy" && (
          <p className="record-editor__note">{t("Searching…")}</p>
        )}
        {lookup === "failed" && (
          <p className="record-editor__note">
            {t("Couldn't reach Open Library.")}
          </p>
        )}
        {covers && covers.length === 0 && (
          <p className="record-editor__note">
            {t("No covers found for this title and author.")}
          </p>
        )}
      </div>
      {covers && covers.length > 0 && (
        <ul className="record-editor__choices" aria-label={t("Covers")}>
          {covers.map((url, i) => (
            <li key={url}>
              <button
                type="button"
                className="record-editor__choice"
                aria-pressed={form.cover === url}
                aria-label={t("Cover {{number}}", { number: i + 1 })}
                onClick={() => set("cover", url)}
              >
                <BookCover src={url} title={form.title} author={form.author} width={60} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="ui-field">
        <span>{t("Title")}</span>
        <input
          ref={titleRef}
          type="text"
          name="title"
          value={form.title}
          aria-invalid={titleError || undefined}
          onChange={(e) => {
            set("title", e.target.value);
            setTitleError(false);
          }}
        />
        {titleError && (
          <span className="ui-field__error" role="alert">
            {t("Enter a title")}
          </span>
        )}
      </label>
      {field("author", "Author")}
      <div className="ui-form__row">
        {field("year", "Year", { inputMode: "numeric", maxLength: 4 })}
        {field("pages", "Pages", { inputMode: "numeric", maxLength: 6 })}
      </div>
      {field("publisher", "Publisher")}
      {field("isbn", "ISBN")}
      {isLinked && (
        <p className="record-editor__note">
          {t("This changes the list entry only. The e-book keeps its own details.")}
        </p>
      )}
      <div className="record-editor__actions">
        <Button variant="secondary" onClick={onCancel}>
          {t("Cancel")}
        </Button>
        <Button type="submit">{t("Save")}</Button>
      </div>
    </form>
  );
};

export default RecordEditor;
