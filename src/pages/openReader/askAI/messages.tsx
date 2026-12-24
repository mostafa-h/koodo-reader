import copyText from "copy-text-to-clipboard";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import NoteContent from "../../../components/noteContent";
import { IconButton } from "../../../components/ui";
import { ConfigService } from "../../../utils/core";
import { openExternalUrl } from "../../../utils/desktop/links";
import { loadTalk, useTalk, type Tab } from "./talks";

const HELLO: Record<Tab, string> = {
  ask: "Hi there! What questions do you have about this chapter?",
  chat: "Hi there! I'm happy to help with any questions about reading or learning",
};

/** An answer's link leaves the book alone. */
const openLink = (event: MouseEvent) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (!link) return;
  event.preventDefault();
  if (/^(https?|mailto):/i.test(link.href)) openExternalUrl(link.href);
};

interface Props {
  tab: Tab;
  bookKey: string;
  /** Changes when Ask AI is opened again: the end is shown then. */
  openedAs: number;
}

const Messages = ({ tab, bookKey, openedAs }: Props) => {
  const { t } = useTranslation();
  const { messages, coming } = useTalk(tab, bookKey);
  const listRef = useRef<HTMLDivElement>(null);
  const mustShowEnd = useRef(false);
  const [news, setNews] = useState("");
  const isWaiting = coming !== null;
  const id = `${tab}-${bookKey}`;
  const before = useRef({ id, isWaiting });

  const showEnd = () => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  };
  useLayoutEffect(() => {
    const isManual = ConfigService.getReaderConfig("isManualScroll") === "yes";
    if (isManual && !mustShowEnd.current) return;
    mustShowEnd.current = false;
    showEnd();
  }, [coming, messages]);
  // Opened, or another tab: what is stored comes with the next drawing.
  useLayoutEffect(() => {
    mustShowEnd.current = true;
    loadTalk(tab, bookKey);
  }, [tab, bookKey, openedAs]);
  // After sending.
  useLayoutEffect(() => {
    if (isWaiting) showEnd();
  }, [isWaiting]);

  // Said to screen readers once, when it is complete, not piece by piece.
  useEffect(() => {
    const last = before.current;
    before.current = { id, isWaiting };
    if (last.id !== id) setNews("");
    else if (isWaiting) setNews("");
    else if (last.isWaiting && messages.at(-1)?.role === "assistant") {
      const texts = listRef.current?.querySelectorAll(".is-answer .note-content");
      setNews(texts?.[texts.length - 1]?.textContent ?? "");
    }
  }, [id, isWaiting, messages]);

  const copy = (content: string) => {
    copyText(content);
    toast.success(t("Copied"));
  };

  return (
    <>
      <div
        ref={listRef}
        className="ask-ai__messages"
        id="ask-ai-messages"
        role="tabpanel"
        aria-label={t(tab === "ask" ? "Reading Assistant" : "Chat Assistant")}
        tabIndex={0}
        onClick={openLink}
      >
        {!messages.length && !isWaiting && (
          <p className="ask-ai__hello">{t(HELLO[tab])}</p>
        )}
        {messages.map(({ role, content }, index) => {
          const isAnswer = role === "assistant";
          return (
            <div
              key={index}
              className={`ask-ai__message ${isAnswer ? "is-answer" : "is-user"}`}
            >
              <NoteContent content={content} type="markdown" />
              {isAnswer && (
                <IconButton
                  icon="copy"
                  size="sm"
                  label={t("Copy")}
                  onClick={() => copy(content)}
                />
              )}
              {isAnswer && index === messages.length - 1 && (
                <p className="ask-ai__warning">
                  {t(
                    "AI-generated content is for reference only. Please verify carefully as it does not constitute professional advice."
                  )}
                </p>
              )}
            </div>
          );
        })}
        {isWaiting && (
          <div className="ask-ai__message is-answer" aria-busy>
            {coming ? (
              <NoteContent content={coming} type="markdown" />
            ) : (
              <span className="ask-ai__thinking">
                <span className="ask-ai__dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                {t("Thinking, please wait...")}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="ask-ai__news" aria-live="polite">
        {news}
      </div>
    </>
  );
};

export default Messages;
