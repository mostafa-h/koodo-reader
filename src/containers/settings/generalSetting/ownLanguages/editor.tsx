import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import SwitchRow from "../../../../components/readerSettings/switchRow";
import { Button, Modal } from "../../../../components/ui";
import type { OwnLanguage } from "../../../../utils/ownLanguages/store";
import {
  findWrongMarks,
  isUsable,
  listEntries,
  type Entry,
  type Texts,
} from "../../../../utils/ownLanguages/texts";
import { exportLanguage } from "./exportLanguage";
import "./editor.css";

/** After this pause in typing (ms) the texts are stored and shown. */
const PAUSE = 400;

const canGrowAlone = CSS.supports("field-sizing", "content");

const grow = (field: HTMLTextAreaElement) => {
  if (canGrowAlone) return;
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight + 2}px`;
};

interface FieldProps {
  entry: Entry;
  start: string;
  isHidden: boolean;
  onChange: (key: string, text: string) => void;
}

/** One text. There are hundreds, so each only draws itself again. */
const Field = memo(({ entry, start, isHidden, onChange }: FieldProps) => {
  const { t } = useTranslation();
  const { key, english, numbers } = entry;
  const [text, setText] = useState(start);
  const wrong = text.trim() ? findWrongMarks(key, text) : [];
  return (
    <label className="language-editor__entry" hidden={isHidden}>
      <span>
        {english}
        {numbers && (
          <small className="language-editor__numbers"> ({numbers})</small>
        )}
      </span>
      <textarea
        aria-label={numbers ? `${english} (${numbers})` : english}
        aria-invalid={wrong.length > 0 || undefined}
        dir="auto"
        rows={1}
        spellCheck
        value={text}
        onFocus={(event) => grow(event.target)}
        onChange={(event) => {
          setText(event.target.value);
          grow(event.target);
          onChange(key, event.target.value);
        }}
      />
      {wrong.length > 0 && (
        <span className="language-editor__wrong">
          {t(
            "Keep {{marks}} as in the English text. Until then the English text is shown.",
            { marks: wrong.join(", ") }
          )}
        </span>
      )}
    </label>
  );
});

interface Props {
  language: OwnLanguage;
  isChosen: boolean;
  onChoose: () => void;
  /** False when it could not be stored. */
  onSave: (language: OwnLanguage) => boolean;
  onClose: () => void;
}

/** Stores what is typed, soon after it is typed. */
const useSaving = (
  language: OwnLanguage,
  onSave: (language: OwnLanguage) => boolean
) => {
  const [texts, setTexts] = useState(language.texts);
  const latest = useRef(texts);
  const isChanged = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** False when something is not stored. */
  const flushRef = useRef<() => boolean>(() => true);
  flushRef.current = () => {
    clearTimeout(timer.current);
    if (!isChanged.current) return true;
    if (!onSave({ ...language, texts: latest.current })) return false;
    isChanged.current = false;
    return true;
  };

  const change = useCallback((key: string, text: string) => {
    const next: Texts = { ...latest.current };
    if (text.trim()) next[key] = text;
    else delete next[key];
    latest.current = next;
    isChanged.current = true;
    setTexts(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), PAUSE);
  }, []);

  useEffect(() => {
    const flush = () => {
      flushRef.current();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, []);

  return { texts, latest, change, flush: () => flushRef.current() };
};

const Editor = ({ language, isChosen, onChoose, onSave, onClose }: Props) => {
  const { t } = useTranslation();
  const { texts, latest, change, flush } = useSaving(language, onSave);
  const [search, setSearch] = useState("");
  const [isOnlyMissing, setIsOnlyMissing] = useState(false);
  const hasFailed = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const entries = useMemo(
    () => listEntries(language.language),
    [language.language]
  );

  // Not while typing in a field: what was just translated stays there.
  const wanted = useDeferredValue(search.trim().toLowerCase());
  const shown = useMemo(() => {
    const matches = ({ key, english }: Entry) =>
      (!isOnlyMissing || !isUsable(key, latest.current[key])) &&
      [english, latest.current[key]].some((text) =>
        text?.toLowerCase().includes(wanted)
      );
    return new Set(entries.filter(matches).map(({ key }) => key));
  }, [entries, wanted, isOnlyMissing, latest]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [shown]);

  const close = () => {
    // Stays open once, so that the texts can still be exported.
    if (!flush() && !hasFailed.current) {
      hasFailed.current = true;
      return;
    }
    onClose();
  };

  return (
    <Modal
      title={`${t("Edit translation")}: ${language.name}`}
      size="lg"
      className="language-editor-window"
      onClose={close}
    >
      <div className="language-editor">
        <div className="language-editor__tools">
          <div className="language-editor__state">
            <span>
              <strong>
                <bdi>{language.name}</bdi>
              </strong>{" "}
              ·{" "}
              {t("{{done}} of {{all}} texts translated", {
                done: entries.filter(({ key }) => isUsable(key, texts[key]))
                  .length,
                all: entries.length,
              })}
            </span>
            <span className="language-editor__buttons">
              <Button
                variant="secondary"
                size="sm"
                icon="download"
                onClick={() => {
                  flush();
                  exportLanguage({ ...language, texts: latest.current });
                }}
              >
                {t("Export translation")}
              </Button>
              {!isChosen && (
                <Button
                  size="sm"
                  onClick={() => {
                    if (flush()) onChoose();
                  }}
                >
                  {t("Use this language")}
                </Button>
              )}
            </span>
          </div>
          <div className="ui-field">
            <input
              type="search"
              aria-label={t("Search texts")}
              placeholder={t("Search texts")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <SwitchRow
            variant="panel"
            title={t("Only texts without a translation")}
            isEnabled={isOnlyMissing}
            onClick={() => setIsOnlyMissing(!isOnlyMissing)}
          />
        </div>
        <div ref={listRef} className="language-editor__list ui-field">
          <p>{t("Leave a field empty to show the English text.")}</p>
          {shown.size === 0 && (
            <p className="language-editor__none">{t("No results found")}</p>
          )}
          {entries.map((entry) => (
            <Field
              key={entry.key}
              entry={entry}
              start={language.texts[entry.key] ?? ""}
              isHidden={!shown.has(entry.key)}
              onChange={change}
            />
          ))}
        </div>
      </div>
    </Modal>
  );
};

export default Editor;
