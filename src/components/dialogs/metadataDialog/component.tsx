import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  searchOpenLibrary,
  type OpenLibraryResult,
} from "../../../utils/catalog/openLibrary";
import { trimSpecialCharacters } from "../../../utils/format";
import { confirmOnEnter } from "../../../utils/ui/confirmOnEnter";
import { BookCover, Button, Modal } from "../../ui";
import "./metadataDialog.css";

/** What was found; empty where the catalogue knows nothing. */
export interface FoundDetails {
  name: string;
  author: string;
  publisher: string;
  cover: string;
  /** The year. */
  published: string;
  subject: string;
  isbn: string;
}

const toDetails = (result: OpenLibraryResult): FoundDetails => ({
  name: result.title,
  author: result.author,
  publisher: result.publisher ?? "",
  cover: result.cover ?? "",
  published: result.year ?? "",
  subject: (result.subjects ?? []).join(", "),
  isbn: result.isbn ?? "",
});

interface Props {
  name: string;
  author: string;
  onApply: (found: FoundDetails) => void;
  onClose: () => void;
}

/** Looks a book up on Open Library. */
const MetadataDialog = ({ name, author, onApply, onClose }: Props) => {
  const { t } = useTranslation();
  const [title, setTitle] = useState(() => trimSpecialCharacters(name));
  const [writer, setWriter] = useState(author);
  const [status, setStatus] = useState("");
  const [results, setResults] = useState<OpenLibraryResult[]>([]);
  const [chosen, setChosen] = useState(-1);
  /** Only the answer to the last search counts. */
  const count = useRef(0);

  const search = async () => {
    if (!title.trim()) {
      toast(t("Please enter book name"));
      return;
    }
    const mine = ++count.current;
    setStatus("Searching…");
    setResults([]);
    setChosen(-1);
    try {
      const found = await searchOpenLibrary(`${title.trim()} ${writer.trim()}`);
      if (mine !== count.current) return;
      setResults(found);
      setStatus(found.length ? "" : "No metadata found");
    } catch (error) {
      if (mine !== count.current) return;
      console.error("Open Library could not be searched", error);
      setStatus("Failed to fetch metadata");
    }
  };

  useEffect(() => {
    if (title) search();
    return () => {
      count.current = -1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal
      title={t("Get metadata")}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button
            disabled={chosen < 0}
            onClick={() => {
              onApply(toDetails(results[chosen]));
              onClose();
            }}
          >
            {t("Apply")}
          </Button>
        </>
      }
    >
      <div className="ui-form">
        <div className="metadata-search">
          <label className="ui-field">
            <span>{t("Book name")}</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={confirmOnEnter(search)}
            />
          </label>
          <label className="ui-field">
            <span>{t("Author")}</span>
            <input
              type="text"
              value={writer}
              onChange={(event) => setWriter(event.target.value)}
              onKeyDown={confirmOnEnter(search)}
            />
          </label>
          <Button variant="secondary" onClick={search}>
            {t("Search")}
          </Button>
        </div>
        <p className="metadata-note">
          {t(
            "Details come from Open Library. What it does not know, such as a description, stays as it is."
          )}
        </p>
        <div className="metadata-status" aria-live="polite">
          {status && t(status)}
        </div>
        {results.length > 0 && (
          <div
            className="metadata-results"
            role="radiogroup"
            aria-label={t("Results")}
          >
            {results.map((result, index) => (
              <label
                key={`${result.sourceId}-${index}`}
                className={
                  "metadata-result" + (index === chosen ? " is-on" : "")
                }
              >
                <input
                  type="radio"
                  name="metadata-result"
                  className="ui-visually-hidden"
                  checked={index === chosen}
                  onChange={() => setChosen(index)}
                />
                <BookCover
                  src={result.cover}
                  title={result.title}
                  author={result.author}
                  width={48}
                  shadow={false}
                />
                <span className="metadata-result__text">
                  <strong>{result.title}</strong>
                  {result.author && <span>{result.author}</span>}
                  {(result.year || result.publisher || result.isbn) && (
                    <small>
                      {[
                        result.year,
                        result.publisher,
                        result.isbn && `ISBN ${result.isbn}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default MetadataDialog;
