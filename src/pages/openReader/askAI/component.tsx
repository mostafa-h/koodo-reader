import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../components/ui";
import type Book from "../../../models/Book";
import { useAppStore } from "../../../store/useAppStore";
import { PHONE_QUERY, useMediaQuery } from "../../../utils/hooks/useMediaQuery";
import Composer from "./composer";
import { exportTalk } from "./exportTalk";
import Messages from "./messages";
import ModelSelect from "./modelSelect";
import {
  closeAskAI,
  setPinned,
  useAskedText,
  useIsAskAIOpen,
  useIsPinned,
} from "./state";
import {
  clearTalk,
  readMessages,
  sendQuestion,
  type Tab,
} from "./talks";
import { useWindow } from "./useWindow";
import "./askAI.css";

const TABS: [Tab, string][] = [
  ["ask", "Reading Assistant"],
  ["chat", "Chat Assistant"],
];

interface Props {
  /** Null until the book is open. */
  book: Book | null;
  /** The text of the open chapter. */
  chapterText: () => Promise<string>;
  /** Gives the keys back to the book. */
  focusBook: () => void;
  /** Leaves the book for the settings, to add an AI model. */
  onAddModel: () => void;
}

const AskAIWindow = ({
  book,
  chapterText,
  onAddModel,
}: Omit<Props, "focusBook"> & { book: Book }) => {
  const { t } = useTranslation();
  const asked = useAskedText();
  const isPinned = useIsPinned();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [tab, setTab] = useState<Tab>("ask");
  const { rect, willPin, header, moveKeys, corner } = useWindow(isPinned);
  const isPressedBeside = useRef(false);


  const clear = () => {
    clearTalk(tab, book.key);
    toast.success(t("Deletion successful"));
  };
  const save = async () => {
    const messages = readMessages(tab, book.key);
    if (!messages.length) {
      toast(t("Nothing to export"));
      return;
    }
    try {
      if ((await exportTalk(book, tab, messages)) === "success")
        toast.success(t("Export successful"));
    } catch (error) {
      console.error("A chat could not be exported", error);
      toast.error(t("Failed to export"));
    }
  };

  const isFree = !isPinned && !isPhone;
  return (
    <div className="open-reader-tools">
      {!isPinned && (
        <div
          className="ask-ai-backdrop"
          onPointerDown={() => {
            isPressedBeside.current = true;
          }}
          onClick={() => {
            if (isPressedBeside.current) closeAskAI();
          }}
        />
      )}
      {willPin && <div className="ask-ai-pin-hint" />}
      <div
        className={
          "ask-ai" +
          (isPinned ? " is-pinned" : "") +
          (isPhone ? " is-sheet" : "")
        }
        role="dialog"
        aria-label={t("Ask AI")}
        style={isFree ? rect : undefined}
        // Moving the pointer out of it while selecting isn't a press beside it.
        onPointerDown={() => {
          isPressedBeside.current = false;
        }}
      >
        <div
          className="ask-ai__head"
          {...(!isPhone && {
            ...header,
            onPointerDown: (event) => {
              const pressed = (event.target as Element).closest("button");
              if (!pressed || pressed.matches(".ask-ai__grip"))
                header.onPointerDown(event);
            },
          })}
        >
          <h2 className="ask-ai__title">{t("Ask AI")}</h2>
          {!isPhone && (
            <>
              <IconButton
                icon="grip"
                size="sm"
                label={t("Move")}
                className="ask-ai__grip"
                onKeyDown={moveKeys}
              />
              <IconButton
                icon="pin"
                size="sm"
                label={t(isPinned ? "Unpin" : "Pin to right")}
                className={isPinned ? "is-active" : undefined}
                onClick={() => setPinned(!isPinned)}
              />
            </>
          )}
          <IconButton
            icon="close"
            size="sm"
            label={t("Close")}
            onClick={closeAskAI}
          />
        </div>
        <div className="ask-ai__bar">
          <div className="ask-ai__tabs open-reader-tabs" role="tablist">
            {TABS.map(([name, label]) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={tab === name}
                aria-controls="ask-ai-messages"
                onClick={() => setTab(name)}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <ModelSelect onAdd={onAddModel} />
          <IconButton
            icon="trash"
            size="sm"
            label={t("Clear chat history")}
            onClick={clear}
          />
          <IconButton
            icon="download"
            size="sm"
            label={t("Export chat history")}
            onClick={save}
          />
        </div>
        <Messages tab={tab} bookKey={book.key} openedAs={asked.id} />
        <Composer
          key={asked.id}
          tab={tab}
          first={`${asked.text}\n`}
          width={isFree ? rect.width : 0}
          onSend={(text) =>
            sendQuestion({ tab, bookKey: book.key, text, chapterText })
          }
        />
        {isFree && (
          <button
            type="button"
            className="ask-ai__corner"
            aria-label={t("Resize")}
            title={t("Resize")}
            {...corner}
          />
        )}
      </div>
    </div>
  );
};

/** Ask AI over the open book. */
const AskAI = ({ book, focusBook, ...rest }: Props) => {
  const isOpen = useIsAskAIOpen();
  const isLoaded = useAppStore((s) => s.manager.assistants !== null);

  useEffect(() => {
    if (!isLoaded) useAppStore.getState().handleFetchAssistants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => void closeAskAI(), [book]);

  const wasOpen = useRef(false);
  useEffect(() => {
    // Its window is gone by now, and the focus with it.
    if (wasOpen.current && !isOpen && document.activeElement === document.body)
      focusBook();
    wasOpen.current = isOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return book && isOpen ? <AskAIWindow book={book} {...rest} /> : null;
};

export default AskAI;
