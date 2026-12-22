import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import "./metadataDialog.css";
import { BookCover, Button, Icon, Modal } from "../../ui";
import { MetadataDialogProps, BookResultItem } from "./types";
import toast from "react-hot-toast";
import { searchOpenLibrary } from "../../../utils/catalog/openLibrary";

interface MetadataState {
  searchName: string;
  searchAuthor: string;
  results: BookResultItem[];
  selectedId: string | null;
  isLoading: boolean;
  error: string;
}

const MetadataDialog = (
  props: Pick<
    MetadataDialogProps,
    | "currentBookName"
    | "currentBookAuthor"
    | "handleMetadataDialog"
    | "handleApplyMetadata"
  >
) => {
  const { t } = useTranslation();
  const [state, setState] = useState<MetadataState>({
    searchName: props.currentBookName || "",
    searchAuthor: props.currentBookAuthor || "",
    results: [],
    selectedId: null,
    isLoading: false,
    error: "",
  });
  const updateState = (patch: Partial<MetadataState>) =>
    setState((prev) => ({ ...prev, ...patch }));
  const { searchName, searchAuthor, results, selectedId, isLoading, error } =
    state;

  useEffect(() => {
    if (state.searchName || state.searchAuthor) {
      handleSearch();
    }
  }, []);

  const handleSearch = async () => {
    if (!searchName.trim()) {
      toast(t("Please enter book name"));
      return;
    }

    updateState({
      isLoading: true,
      error: "",
      results: [],
      selectedId: null,
    });

    try {
      // Free lookup through Open Library instead of Koodo's paid service.
      const found = await searchOpenLibrary(
        [searchName, searchAuthor].filter((part) => part.trim()).join(" ")
      );
      const data: BookResultItem[] = found.map((item) => ({
        key: item.sourceId,
        name: item.title,
        author: item.author,
        publisher: item.publisher,
        cover: item.cover,
        isbn: item.isbn,
        pub_date: item.year,
        pages: item.pages,
        categories: item.subjects ? item.subjects.join(", ") : undefined,
      }));
      updateState({
        results: data,
        isLoading: false,
        error: data.length ? "" : t("No metadata found"),
      });
    } catch {
      updateState({
        isLoading: false,
        error: t("Failed to fetch metadata"),
      });
    }
  };

  const handleApply = () => {
    const item = results.find((r) => r.key === selectedId);
    if (!item) return;
    props.handleApplyMetadata({
      name: item.name,
      author: item.author,
      publisher: item.publisher,
      cover: item.cover,
      published: item.pub_date,
      subject: item.categories,
      isbn: item.isbn,
    });
    props.handleMetadataDialog(false);
  };

  const handleCancel = () => {
    props.handleMetadataDialog(false);
  };

  return (
    <Modal
      title={t("Get metadata")}
      size="md"
      onClose={handleCancel}
      footer={
        <>
          <Button variant="secondary" onClick={handleCancel}>
            {t("Cancel")}
          </Button>
          <Button disabled={!selectedId} onClick={handleApply}>
            {t("Apply")}
          </Button>
        </>
      }
    >
      <form
        className="metadata-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          handleSearch();
        }}
      >
        <label className="ui-field">
          <span>{t("Book name")}</span>
          <input
            type="text"
            value={searchName}
            onChange={(e) => updateState({ searchName: e.target.value })}
          />
        </label>
        <label className="ui-field">
          <span>{t("Author")}</span>
          <input
            type="text"
            value={searchAuthor}
            onChange={(e) => updateState({ searchAuthor: e.target.value })}
          />
        </label>
        <Button type="submit" variant="secondary" disabled={isLoading}>
          {t("Search")}
        </Button>
      </form>
      <p className="ui-modal__muted">
        {t(
          "Details come from Open Library. What it does not know, such as a description, stays as it is."
        )}
      </p>
      <div aria-live="polite" aria-busy={isLoading}>
        {isLoading && <p className="metadata-status">{t("Searching…")}</p>}
        {!isLoading && error && <p className="metadata-status">{error}</p>}
      </div>
      {!isLoading && results.length > 0 && (
        <div className="metadata-results" role="radiogroup" aria-label={t("Results")}>
          {results.map((item) => (
            <label
              key={item.key}
              className={
                "metadata-result" + (selectedId === item.key ? " is-on" : "")
              }
            >
              <input
                type="radio"
                name="metadata-result"
                className="ui-visually-hidden"
                checked={selectedId === item.key}
                onChange={() => updateState({ selectedId: item.key })}
              />
              <BookCover
                src={item.cover}
                title={item.name}
                author={item.author}
                width={48}
              />
              <span className="metadata-result__text">
                <span className="metadata-result__title">{item.name}</span>
                <span>{item.author}</span>
                <span className="metadata-result__meta">
                  {[
                    item.pub_date,
                    item.publisher,
                    item.isbn && `${t("ISBN")} ${item.isbn}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {selectedId === item.key && <Icon name="check" size={18} />}
            </label>
          ))}
        </div>
      )}
    </Modal>
  );
};

export default MetadataDialog;
