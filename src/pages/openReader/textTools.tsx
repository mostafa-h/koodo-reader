/**
 * Translate, Dictionary and Ask AI for the open reader. These reuse the old
 * reader's popups (PopupBox with PopupTrans, PopupDict and PopupAssist),
 * which read the selected text, the book and the plugins from the store.
 * This sets those for the new reader and shows the popup.
 */
import React, { useEffect } from "react";
import PopupBox from "../../components/popups/popupBox";
import { useAppStore } from "../../store/useAppStore";
import type Book from "../../models/Book";

export type TextTool = "trans" | "dict" | "assistant";
const TOOLS: string[] = ["trans", "dict", "assistant"];

/** The sentence around a selection, for the dictionary's example. */
export const selectionSentence = (range: Range) => {
  const selected = range.toString().trim();
  const node = range.commonAncestorContainer;
  const el = node.nodeType === 3 ? node.parentElement : (node as Element);
  const full = (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  const parts = full.split(/([.!?。！？])\s*/);
  for (let i = 0; i < parts.length; i += 2) {
    const sentence = (parts[i] + (parts[i + 1] ?? "")).trim();
    if (sentence.includes(selected)) return sentence;
  }
  return full;
};

/** Opens a tool for the selected text. */
export const openTextTool = (tool: TextTool, range: Range) => {
  const store = useAppStore.getState();
  const text = range.toString().trim();
  if (!text) return;
  if (tool === "assistant") {
    store.handleQuoteText(text);
  } else {
    store.handleOriginalText(text);
    if (tool === "dict") store.handleOriginalSentence(selectionSentence(range));
  }
  store.handleMenuMode(tool);
  store.handleOpenMenu(true);
};

export const closeTextTool = () => {
  const store = useAppStore.getState();
  if (TOOLS.includes(store.viewArea.menuMode)) {
    store.handleOpenMenu(false);
    store.handleMenuMode("");
  }
};

interface Props {
  book: Book | null;
  /** The text of the chapter on screen, for Ask AI without a selection. */
  chapterText: () => Promise<string>;
  chapter: string;
  sectionIndex: number;
}

/** Hosts the popups and lends them what they read from the old reader. */
const TextTools: React.FC<Props> = ({
  book,
  chapterText,
  chapter,
  sectionIndex,
}) => {
  const isOpenMenu = useAppStore((s) => s.viewArea.isOpenMenu);
  const menuMode = useAppStore((s) => s.viewArea.menuMode);
  const isDockedRight = useAppStore((s) => s.reader.isDockedRight);
  const plugins = useAppStore((s) => s.manager.plugins);
  const chapterTextRef = React.useRef(chapterText);
  chapterTextRef.current = chapterText;

  useEffect(() => {
    const store = useAppStore.getState();
    if (!store.manager.plugins) store.handleFetchPlugins();
  }, []);

  useEffect(() => {
    if (!book) return;
    const store = useAppStore.getState();
    const previousBook = store.book.currentBook;
    const previousHtmlBook = store.reader.htmlBook;
    store.handleReadingBook(book);
    // Ask AI reads the chapter through the old reader's rendition.
    store.handleHtmlBook({
      key: book.key,
      chapters: [],
      flattenChapters: [],
      rendition: { chapterText: () => chapterTextRef.current() },
    } as any);
    return () => {
      const now = useAppStore.getState();
      closeTextTool();
      now.handleReadingBook(previousBook);
      now.handleHtmlBook(previousHtmlBook);
    };
  }, [book]);

  const show =
    !!book &&
    plugins !== null &&
    TOOLS.includes(menuMode) &&
    (isOpenMenu || isDockedRight);
  if (!show) return null;
  return (
    <div className={"open-reader-tools" + (isDockedRight ? " is-docked" : "")}>
      <PopupBox
        {...({
          rendition: null,
          rect: null,
          chapterDocIndex: sectionIndex,
          chapter,
        } as any)}
      />
    </div>
  );
};

export default TextTools;
