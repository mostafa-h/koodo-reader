/**
 * Ask AI for the open reader. It shows the popup and lends it the selected
 * text, the book and the chapter through the store.
 */
import React, { useEffect, useRef } from "react";
import PopupBox from "../../components/popups/popupBox";
import { useAppStore } from "../../store/useAppStore";
import type Book from "../../models/Book";

const ASK_AI = "assistant";

export const openAskAI = (range: Range) => {
  const text = range.toString().trim();
  if (!text) return;
  const store = useAppStore.getState();
  store.handleQuoteText(text);
  store.handleMenuMode(ASK_AI);
  store.handleOpenMenu(true);
};

export const closeAskAI = () => {
  const store = useAppStore.getState();
  if (store.viewArea.menuMode !== ASK_AI) return;
  store.handleOpenMenu(false);
  store.handleMenuMode("");
};

/** Whether an AI model is picked, so Ask AI can answer. */
export const useCanAskAI = () =>
  useAppStore((s) => !!s.manager.assistants?.length);

/** Whether Ask AI is pinned to the right side of the window. */
export const useIsAskAIDocked = () =>
  useAppStore((s) => s.reader.isDockedRight && s.viewArea.menuMode === ASK_AI);

interface Props {
  book: Book | null;
  /** The text of the chapter on screen, for questions without a selection. */
  chapterText: () => Promise<string>;
  chapter: string;
  sectionIndex: number;
}

const TextTools: React.FC<Props> = ({
  book,
  chapterText,
  chapter,
  sectionIndex,
}) => {
  const isOpen = useAppStore((s) => s.viewArea.isOpenMenu);
  const isAskAI = useAppStore((s) => s.viewArea.menuMode === ASK_AI);
  const isDocked = useAppStore((s) => s.reader.isDockedRight);
  const isLoaded = useAppStore((s) => s.manager.assistants !== null);
  const latestChapterText = useRef(chapterText);
  latestChapterText.current = chapterText;

  useEffect(() => {
    if (!isLoaded) useAppStore.getState().handleFetchAssistants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!book) return;
    const { book: before, reader, ...store } = useAppStore.getState();
    store.handleReadingBook(book);
    store.handleHtmlBook({
      key: book.key,
      chapters: [],
      flattenChapters: [],
      rendition: { chapterText: () => latestChapterText.current() },
    } as any);
    return () => {
      closeAskAI();
      store.handleReadingBook(before.currentBook);
      store.handleHtmlBook(reader.htmlBook);
    };
  }, [book]);

  if (!book || !isLoaded || !isAskAI || !(isOpen || isDocked)) return null;
  const popup: any = {
    rendition: null,
    rect: null,
    chapterDocIndex: sectionIndex,
    chapter,
  };
  return (
    <div className={"open-reader-tools" + (isDocked ? " is-docked" : "")}>
      <PopupBox {...popup} />
    </div>
  );
};

export default TextTools;
