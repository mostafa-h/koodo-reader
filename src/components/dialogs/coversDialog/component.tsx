import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import CoverUtil from "../../../utils/file/coverUtil";
import DatabaseService from "../../../utils/storage/databaseService";
import { CoverOutcome, getCovers } from "../../../utils/catalog/bookCovers";
import SwitchRow from "../../readerSettings/switchRow";
import { Button, Modal, ProgressBar } from "../../ui";
import "./coversDialog.css";

interface Props {
  keys: string[];
  onClose: () => void;
}

type Results = Record<CoverOutcome, string[]>;
const NONE: Results = { added: [], kept: [], missing: [], failed: [] };

/** Looks up covers on Open Library for the selected library books. */
const CoversDialog: React.FC<Props> = ({ keys, onClose }) => {
  const { t } = useTranslation();
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleRefreshBookCover = useAppStore((s) => s.handleRefreshBookCover);
  const [step, setStep] = useState<"ask" | "busy" | "done">("ask");
  const [withCover, setWithCover] = useState(0);
  const [replace, setReplace] = useState(false);
  const [results, setResults] = useState<Results>(NONE);
  const isCancelled = useRef(false);

  useEffect(() => {
    isCancelled.current = false;
    (async () => {
      const books = await DatabaseService.getRecordsByKeys(keys, "books");
      const has = await Promise.all(
        books.map((book) => CoverUtil.isCoverExist(book))
      );
      setWithCover(has.filter(Boolean).length);
    })();
    return () => {
      isCancelled.current = true;
    };
  }, [keys]);

  const done = Object.values(results).reduce((sum, list) => sum + list.length, 0);
  const isNothingToDo = !replace && withCover >= keys.length;

  const start = async () => {
    setStep("busy");
    await getCovers(keys, {
      replace,
      isCancelled: () => isCancelled.current,
      onDone: (book, outcome) => {
        setResults((prev) => ({
          ...prev,
          [outcome]: [...prev[outcome], book.name],
        }));
        if (outcome === "added") handleRefreshBookCover(book.key);
      },
    });
    handleFetchBooks();
    setStep("done");
  };

  const stop = () => {
    isCancelled.current = true;
    if (step !== "busy") onClose();
  };

  const names = (title: string, list: string[]) =>
    list.length > 0 && (
      <section className="covers-dialog__names">
        <h3>{title}</h3>
        <ul>
          {list.map((name, i) => (
            <li key={i}>{name}</li>
          ))}
        </ul>
      </section>
    );

  return (
    <Modal
      title={t("Get covers")}
      onClose={stop}
      closeOnBackdrop={step !== "busy"}
      footer={
        step === "ask" ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t("Cancel")}
            </Button>
            <Button onClick={start} disabled={isNothingToDo}>
              {t("Get covers")}
            </Button>
          </>
        ) : step === "busy" ? (
          <Button variant="secondary" onClick={stop}>
            {t("Stop")}
          </Button>
        ) : (
          <Button onClick={onClose}>{t("Done")}</Button>
        )
      }
    >
      {step === "ask" && (
        <>
          <p>
            {t("Selected books: {{total}}. With a cover already: {{count}}.", {
              total: keys.length,
              count: withCover,
            })}
          </p>
          <p className="ui-modal__muted">
            {t(
              "Titles, authors and ISBNs are sent to Open Library to find the covers. Nothing else about your books changes."
            )}
          </p>
          {withCover > 0 && (
            <SwitchRow
              variant="panel"
              title={t("Replace covers they already have")}
              isEnabled={replace}
              onClick={() => setReplace((on) => !on)}
            />
          )}
        </>
      )}
      {step === "busy" && (
        <div aria-live="polite">
          <p>
            {t("{{done}} of {{total}} books", { done, total: keys.length })}
          </p>
          <ProgressBar value={done / keys.length} label={t("Get covers")} />
        </div>
      )}
      {step === "done" && (
        <div role="status">
          <p className="ui-modal__subject">
            {t("Covers added: {{count}}", { count: results.added.length })}
          </p>
          {results.kept.length > 0 && (
            <p className="ui-modal__muted">
              {t("Kept as they were: {{count}}", { count: results.kept.length })}
            </p>
          )}
          {names(t("No matching cover found"), results.missing)}
          {names(t("Couldn't be downloaded. Try again later."), results.failed)}
          {results.missing.length > 0 && (
            <p className="ui-modal__muted">
              {t(
                "A book needs an author or an ISBN to be matched. You can add them, or pick a picture yourself, with Edit."
              )}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
};

export default CoversDialog;
