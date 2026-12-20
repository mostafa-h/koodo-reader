/**
 * The open reader (preview): shows EPUB, MOBI/AZW, FB2, CBZ and PDF with
 * foliate-js's <foliate-view> and pdf.js, instead of Koodo's closed engine.
 *
 * Covers reading, page turning, contents, progress, the main text and theme
 * settings, and highlights and notes (shared with the old reader). Search,
 * read aloud and the other reader tools come in the next steps of stage 4
 * (docs/ROADMAP.md).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { isElectron } from "react-device-detect";
import toast from "react-hot-toast";
import "./openReader.css";
import Book from "../../models/Book";
import Note from "../../models/Note";
import BookUtil from "../../utils/file/bookUtil";
import DatabaseService from "../../utils/storage/databaseService";
import {
  AppConfig,
  CollectionUtil,
  ConfigService,
  ReadingTimeUtil,
} from "../../utils/core";
import { getPdfPassword } from "../../utils/common";
import { createReadingPlatform } from "../../utils/reader/readingPlatform";
import { readingThemes } from "../../constants/themeList";
import { APP_NAME } from "../../constants/brand";
import { IconButton } from "../../components/ui";
import { openBook, type FoliateBook } from "../../engine/openBook";
import { makePDF } from "../../engine/pdfBook";
import {
  bookCSS,
  isSpread,
  layoutAttributes,
  loadSettings,
  storedValue,
  type ReaderSettings,
} from "../../engine/reader/settings";
import {
  nextRecord,
  startLocation,
  type LegacyFields,
  type RelocateDetail,
  type StartLocation,
} from "../../engine/reader/position";
import {
  findLegacyBlock,
  legacyPositionAt,
  rangeAtStart,
} from "../../engine/reader/legacy";
import { Annotations, highlightUtil, type PageSelection } from "./annotations";

declare var window: any;

type Panel = "toc" | "settings" | null;
type TocTab = "contents" | "highlights";

/** A selection with where to show its menu (window coordinates). */
interface SelectionMenu extends PageSelection {
  x: number;
  top: number;
  bottom: number;
}

/** The note being written or edited. */
interface NoteEditor {
  note?: Note;
  selection?: PageSelection;
  text: string;
  notes: string;
  color: string;
}

interface TocItem {
  label: string;
  href: string;
  subitems?: TocItem[] | null;
}

interface Progress {
  fraction: number;
  chapter: string;
  page: string;
  tocHref: string;
}

const FONT_OPTIONS = ["", "serif", "sans-serif", "monospace"];
const LINE_HEIGHTS = [1, 1.25, 1.5, 1.75, 2];
const collectionUtil = new CollectionUtil(ConfigService);
const BACKGROUNDS: string[] = AppConfig.HighlightPresetColors.background;
const UNDERLINES: string[] = AppConfig.HighlightPresetColors.underline;

/** Highlights over a dark page are drawn lighter and without darkening. */
const isDark = (color: string) => {
  const rgb = color.match(/\d+(\.\d+)?/g)?.map(Number);
  let r = 255,
    g = 255,
    b = 255;
  if (color.startsWith("#") && color.length >= 7) {
    [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  } else if (rgb && rgb.length >= 3) {
    [r, g, b] = rgb;
  }
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
};

/** The old reader's position fields for where the new reader is. */
const legacyFields = (view: any, detail: any): LegacyFields | null => {
  const index = detail?.section?.current;
  if (!Number.isFinite(index)) return null;
  const node: Node | undefined = detail.range?.startContainer;
  const body = node?.ownerDocument?.body;
  if (view?.isFixedLayout || !node || !body) {
    return { chapterDocIndex: index, text: "", count: "" };
  }
  const at = legacyPositionAt(body, node);
  return {
    chapterDocIndex: index,
    text: at?.text ?? "",
    count: at?.count ?? "",
  };
};

/** Opens a book where the old reader's position fields point. */
const goToLegacy = async (
  view: any,
  start: Extract<StartLocation, { kind: "legacy" }>
) => {
  const sections = view.book?.sections ?? [];
  const index = Math.min(start.index, Math.max(0, sections.length - 1));
  if (view.isFixedLayout) return view.goTo(index);
  // The old reader's order: a page number first (it keeps one inside very
  // long blocks, and leaves `text` as it was), then the text, else the
  // chapter's start.
  const page = parseInt(start.page, 10);
  if (page > 0) {
    // Its layout differs, so this lands on the nearest page here.
    await view.goTo(index);
    const pages = Number(view.renderer?.pages) - 2;
    if (
      page > 1 &&
      pages > 1 &&
      view.renderer?.getAttribute?.("flow") !== "scrolled"
    )
      await view.renderer.scrollToAnchor(Math.min(1, (page - 1) / (pages - 1)));
    return;
  }
  if (!start.text) return view.goTo(index);
  const doc: Document | undefined = await sections[index]?.createDocument?.();
  const block = doc?.body ? findLegacyBlock(doc.body, start) : null;
  if (!doc || !block) return view.goTo(index);
  return view.goTo(view.getCFI(index, rangeAtStart(doc, block)));
};

const plainNote = (note: Note) =>
  note.type === "html" ? note.notes.replace(/<[^>]+>/g, " ") : note.notes;

/**
 * "page / pages" within the current chapter of a paginated book. foliate
 * keeps a blank page before and after each chapter, which are not counted.
 */
const chapterPage = (renderer: any) => {
  if (!renderer || renderer.getAttribute?.("flow") === "scrolled") return "";
  const pages = Number(renderer.pages) - 2;
  const page = Number(renderer.page);
  if (!Number.isFinite(pages) || pages < 1 || !Number.isFinite(page)) return "";
  return `${Math.min(Math.max(page, 1), pages)} / ${pages}`;
};

/** The chapter shown under the title; not when it repeats the title or is
 * an image's file name (comics list their pages that way). */
const chapterLabel = (label: string | undefined, bookName: string) => {
  const text = (label ?? "").trim();
  if (!text || text === bookName.trim()) return "";
  if (/\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(text)) return "";
  return text;
};

const exitReader = () => {
  if (isElectron) {
    window.electronAPI.invoke(
      ConfigService.getReaderConfig("isOpenInMain") === "yes"
        ? "exit-tab"
        : "exit-reader",
      "ping"
    );
  } else {
    window.close();
    // A tab the app did not open cannot close itself.
    setTimeout(() => (window.location.hash = "#/manager/home"), 100);
  }
};

const OpenReader: React.FC = () => {
  const { t } = useTranslation();
  const { key = "" } = useParams();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<any>(null);
  const bookRef = useRef<Book | null>(null);
  const dataRef = useRef<ArrayBuffer | null>(null);
  const foliateRef = useRef<FoliateBook | null>(null);
  const settingsRef = useRef<ReaderSettings>(
    loadSettings((k) => ConfigService.getReaderConfig(k))
  );
  const lastDetailRef = useRef<RelocateDetail | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerRef = useRef<ReadingTimeUtil | null>(null);
  const annotationsRef = useRef<Annotations | null>(null);
  const annotationClickRef = useRef(0);
  const selectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [toc, setToc] = useState<TocItem[]>([]);
  const [isFixedLayout, setFixedLayout] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [isChromeVisible, setChromeVisible] = useState(true);
  const [settings, setSettings] = useState(settingsRef.current);
  const [tocTab, setTocTab] = useState<TocTab>("contents");
  const [selection, setSelection] = useState<SelectionMenu | null>(null);
  const [editor, setEditor] = useState<NoteEditor | null>(null);
  const [, setNotesVersion] = useState(0);
  const [progress, setProgress] = useState<Progress>({
    fraction: 0,
    chapter: "",
    page: "",
    tocHref: "",
  });

  const savePosition = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const detail = lastDetailRef.current;
    if (!detail || !key) return;
    const record = ConfigService.getObjectConfig(key, "recordLocation", {});
    ConfigService.setObjectConfig(
      key,
      nextRecord(record, detail, legacyFields(viewRef.current, detail)),
      "recordLocation"
    );
  }, [key]);

  /** Applies text and layout settings to a reflowable book. */
  const applyLayout = useCallback((view: any, s: ReaderSettings) => {
    if (!view?.renderer || view.isFixedLayout) return;
    const layout = layoutAttributes(s);
    view.renderer.setAttribute("flow", layout.flow);
    view.renderer.setAttribute("gap", layout.gap);
    view.renderer.setAttribute("margin", `${layout.margin}px`);
    view.renderer.setAttribute("max-inline-size", `${layout.maxInlineSize}px`);
    view.renderer.setAttribute(
      "max-column-count",
      String(layout.maxColumnCount)
    );
    view.renderer.setStyles?.(bookCSS(s));
  }, []);

  /** Colours highlights for the page's background. */
  const applyHighlightLook = useCallback((view: any, s: ReaderSettings) => {
    if (!view) return;
    const dark = isDark(s.backgroundColor);
    view.style.setProperty("--overlayer-highlight-opacity", dark ? ".4" : "1");
    view.style.setProperty(
      "--overlayer-highlight-blend-mode",
      dark ? "normal" : "multiply"
    );
  }, []);

  /** Shows the highlight menu for the selection in a page, if any. */
  const checkSelection = useCallback((doc: Document, index: number) => {
    const sel = doc.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !sel.toString().trim()) {
      setSelection(null);
      return;
    }
    const range = sel.getRangeAt(0).cloneRange();
    const rect = range.getBoundingClientRect();
    const frame = (
      doc.defaultView?.frameElement as HTMLElement | null
    )?.getBoundingClientRect();
    setSelection({
      doc,
      index,
      range,
      x: (frame?.left ?? 0) + rect.left + rect.width / 2,
      top: (frame?.top ?? 0) + rect.top,
      bottom: (frame?.top ?? 0) + rect.bottom,
    });
  }, []);

  const openNote = useCallback((note: Note) => {
    annotationClickRef.current = Date.now();
    setSelection(null);
    setEditor({
      note,
      text: note.text,
      notes: note.notes,
      color: note.color || highlightUtil.getNoteHighlightString(),
    });
  }, []);

  const onRelocate = useCallback(
    (event: CustomEvent) => {
      const detail = event.detail;
      lastDetailRef.current = detail;
      const view = viewRef.current;
      const total = view?.book?.sections?.length ?? 0;
      const page = view?.isFixedLayout
        ? `${(detail.section?.current ?? 0) + 1} / ${total}`
        : chapterPage(view?.renderer);
      setProgress({
        fraction: Number.isFinite(detail.fraction) ? detail.fraction : 0,
        chapter: chapterLabel(
          detail.tocItem?.label,
          bookRef.current?.name ?? ""
        ),
        page,
        tocHref: detail.tocItem?.href ?? "",
      });
      if (!saveTimerRef.current) {
        saveTimerRef.current = setTimeout(savePosition, 800);
      }
    },
    [savePosition]
  );

  const turn = useCallback((direction: "left" | "right" | "prev" | "next") => {
    const view = viewRef.current;
    if (!view) return;
    if (direction === "left") view.goLeft();
    else if (direction === "right") view.goRight();
    else if (direction === "prev") view.prev();
    else view.next();
  }, []);

  const onKey = useCallback(
    (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
      if (event.key === "ArrowLeft") turn("left");
      else if (event.key === "ArrowRight") turn("right");
      else if (event.key === "PageUp") turn("prev");
      else if (event.key === "PageDown" || event.key === " ") turn("next");
      else if (event.key === "Escape") {
        setPanel(null);
        setSelection(null);
        setEditor(null);
      } else return;
      event.preventDefault();
    },
    [turn]
  );

  /**
   * Taps on the page: left third back, right third forward, middle shows the
   * bars. Taps come from inside a book page, or from the margins around it.
   */
  const onPageClick = useCallback(
    (event: MouseEvent) => {
      const doc = (event.target as Node | null)?.ownerDocument;
      if (!doc) return;
      if (doc.getSelection()?.toString()) return;
      // A click on a highlight opens its note instead.
      if (Date.now() - annotationClickRef.current < 400) return;
      if (
        doc !== document &&
        annotationsRef.current?.isOnHighlight(doc, event.clientX, event.clientY)
      )
        return;
      const pdfNote =
        doc !== document &&
        annotationsRef.current?.pdfNoteAt(doc, event.clientX, event.clientY);
      if (pdfNote) {
        openNote(pdfNote);
        return;
      }
      if (editor) {
        setEditor(null);
        return;
      }
      if ((event.target as Element).closest?.("a[href]")) return;
      const frame =
        doc === document
          ? null
          : (doc.defaultView?.frameElement as HTMLElement | null);
      const x = (frame?.getBoundingClientRect().left ?? 0) + event.clientX;
      const third = window.innerWidth / 3;
      if (panel) setPanel(null);
      else if (x < third) turn("left");
      else if (x > third * 2) turn("right");
      else setChromeVisible((visible) => !visible);
    },
    [editor, openNote, panel, turn]
  );
  const onPageClickRef = useRef(onPageClick);
  onPageClickRef.current = onPageClick;

  /** Builds a foliate-js book and shows it, then goes to `target`. */
  const showBook = useCallback(
    async (target?: string) => {
      const book = bookRef.current;
      const data = dataRef.current;
      const host = hostRef.current;
      if (!book || !data || !host) return;
      viewRef.current?.close?.();
      viewRef.current?.remove();
      foliateRef.current?.destroy?.();

      const format = book.format.toLowerCase();
      const foliateBook =
        format === "pdf"
          ? await makePDF(data, {
              password: getPdfPassword(book),
              onPageRendered: (index, doc) =>
                annotationsRef.current?.drawPdfPage(index, doc),
            })
          : await openBook(data, `${book.name}.${format}`);
      if (foliateBook.rendition?.layout === "pre-paginated") {
        // Single pages unless two pages were chosen.
        foliateBook.rendition = {
          ...foliateBook.rendition,
          spread: isSpread(settingsRef.current) ? undefined : "none",
        };
      }
      foliateRef.current = foliateBook;

      await import("../../engine/foliate/view.js");
      const view: any = document.createElement("foliate-view");
      view.className = "open-reader-view";
      host.append(view);
      viewRef.current = view;
      applyHighlightLook(view, settingsRef.current);
      const annotations = new Annotations(view, key, format === "pdf", () =>
        setNotesVersion((v) => v + 1)
      );
      annotationsRef.current = annotations;
      await annotations.load().catch((err) => {
        console.error("Could not load highlights", err);
      });
      view.addEventListener("relocate", onRelocate);
      view.addEventListener("load", (event: CustomEvent) => {
        const doc: Document = event.detail.doc;
        const index: number = event.detail.index;
        doc.addEventListener("keydown", onKey);
        doc.addEventListener("click", (e) => onPageClickRef.current(e));
        doc.addEventListener("selectionchange", () => {
          if (selectionTimerRef.current)
            clearTimeout(selectionTimerRef.current);
          selectionTimerRef.current = setTimeout(
            () => checkSelection(doc, index),
            300
          );
        });
      });
      view.addEventListener("create-overlay", (event: CustomEvent) => {
        annotations.showSection(event.detail.index).catch((err) => {
          console.error("Could not draw highlights", err);
        });
      });
      view.addEventListener("draw-annotation", annotations.onDraw);
      view.addEventListener("show-annotation", (event: CustomEvent) => {
        const note = annotations.noteForValue(event.detail.value);
        if (note) openNote(note);
      });
      view.addEventListener("external-link", (event: CustomEvent) => {
        event.preventDefault();
        // Only web and mail links leave the book; never javascript: or file:.
        const href = String(event.detail.a?.href ?? "");
        if (/^(https?|mailto):/i.test(href)) {
          window.open(href, "_blank", "noopener,noreferrer");
        }
      });
      await view.open(foliateBook);
      setFixedLayout(!!view.isFixedLayout);
      setToc((foliateBook.toc as TocItem[]) ?? []);
      applyLayout(view, settingsRef.current);

      const start = target
        ? { kind: "cfi" as const, cfi: target }
        : startLocation(
            ConfigService.getObjectConfig(key, "recordLocation", {})
          );
      try {
        if (start.kind === "cfi") await view.init({ lastLocation: start.cfi });
        else if (start.kind === "legacy") await goToLegacy(view, start);
        else if (start.kind === "fraction")
          await view.goToFraction(start.fraction);
        else await view.next();
      } catch (err) {
        console.warn("Could not restore the position", err);
        await view.next();
      }
    },
    [
      applyHighlightLook,
      applyLayout,
      checkSelection,
      key,
      onKey,
      onRelocate,
      openNote,
    ]
  );

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const book: Book | null = await DatabaseService.getRecord(key, "books");
        if (!book) throw new Error(t("Book not exists"));
        bookRef.current = book;
        setTitle(book.name);
        document.title = `${book.name} - ${APP_NAME}`;
        // Per-book styles, like the old reader.
        window.currentBookKey = ConfigService.getAllListConfig(
          "seperateStyleBooks"
        ).includes(key)
          ? key
          : "";
        settingsRef.current = loadSettings((k) =>
          ConfigService.getReaderConfig(k)
        );
        setSettings(settingsRef.current);
        const data = await BookUtil.fetchBook(
          key,
          book.format.toLowerCase(),
          true,
          book.path
        );
        if (!data || !(data as ArrayBuffer).byteLength) {
          throw new Error(t("Book not exists"));
        }
        dataRef.current = data as ArrayBuffer;
        if (cancelled) return;
        await showBook();
        if (cancelled) return;
        setStatus("ready");
        ConfigService.setListConfig(
          collectionUtil.getRecentBookKey(key),
          "recentBooks"
        );
        timerRef.current = new ReadingTimeUtil(
          ConfigService,
          createReadingPlatform()
        );
        timerRef.current.start(key);
      } catch (err: any) {
        console.error(err);
        if (cancelled) return;
        setError(err?.message || String(err));
        setStatus("error");
      }
    };
    run();
    document.addEventListener("keydown", onKey);
    const onHide = () => {
      if (document.visibilityState === "hidden") savePosition();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", savePosition);
    return () => {
      cancelled = true;
      savePosition();
      timerRef.current?.stop();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", savePosition);
      viewRef.current?.close?.();
      viewRef.current?.remove();
      foliateRef.current?.destroy?.();
    };
    // Runs once per book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const changeSetting = async <K extends keyof ReaderSettings>(
    name: K,
    value: ReaderSettings[K]
  ) => {
    const next = { ...settingsRef.current, [name]: value };
    settingsRef.current = next;
    setSettings(next);
    ConfigService.setReaderConfig(name, storedValue(name, value));
    const view = viewRef.current;
    if (name === "pdfReaderMode" && view?.isFixedLayout) {
      // Spreads are set when a fixed-layout book opens.
      await showBook(lastDetailRef.current?.cfi);
    } else {
      applyLayout(view, next);
    }
  };

  const changeTheme = (theme: (typeof readingThemes)[number]) => {
    const next = {
      ...settingsRef.current,
      backgroundColor: theme.backgroundColor,
      textColor: theme.textColor,
    };
    settingsRef.current = next;
    setSettings(next);
    ConfigService.setReaderConfig("backgroundColor", theme.backgroundColor);
    ConfigService.setReaderConfig("textColor", theme.textColor);
    applyLayout(viewRef.current, next);
    applyHighlightLook(viewRef.current, next);
  };

  const goToHref = async (href: string) => {
    await viewRef.current?.goTo(href);
    setPanel(null);
  };

  const chapterInfo = () => {
    const detail: any = lastDetailRef.current;
    return {
      label: detail?.tocItem?.label?.trim() ?? "",
      href: detail?.tocItem?.href ?? "",
      fraction: Number.isFinite(detail?.fraction) ? detail.fraction : 0,
    };
  };

  const clearSelection = (sel: PageSelection) => {
    sel.doc.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  const highlightSelection = async (color: string) => {
    const sel = selection;
    if (!sel) return;
    clearSelection(sel);
    try {
      await annotationsRef.current?.create(sel, color, "", chapterInfo());
    } catch (err) {
      console.error(err);
      toast.error(t("Could not save the highlight"));
    }
  };

  const noteSelection = () => {
    const sel = selection;
    if (!sel) return;
    setSelection(null);
    setEditor({
      selection: sel,
      text: sel.range.toString(),
      notes: "",
      color: highlightUtil.getNoteHighlightString(),
    });
  };

  const copySelection = async () => {
    const sel = selection;
    if (!sel) return;
    const text = sel.range.toString();
    clearSelection(sel);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Could not copy the text"));
    }
  };

  const saveEditor = async () => {
    const current = editor;
    const annotations = annotationsRef.current;
    if (!current || !annotations) return;
    setEditor(null);
    try {
      if (current.note) {
        await annotations.update(current.note, {
          notes: current.notes,
          color: current.color,
        });
      } else if (current.selection) {
        current.selection.doc.getSelection()?.removeAllRanges();
        await annotations.create(
          current.selection,
          current.color,
          current.notes,
          chapterInfo()
        );
      }
    } catch (err) {
      console.error(err);
      toast.error(t("Could not save the highlight"));
    }
  };

  const deleteEditorNote = async () => {
    const note = editor?.note;
    if (!note) return;
    setEditor(null);
    await annotationsRef.current?.remove(note);
  };

  const annotations = annotationsRef.current;
  const sortedNotes = annotations
    ? [...annotations.notes].sort(
        (a, b) =>
          (annotations.sectionOf(a) ?? 0) - (annotations.sectionOf(b) ?? 0) ||
          parseFloat(a.percentage) - parseFloat(b.percentage) ||
          Number(a.key) - Number(b.key)
      )
    : [];

  const swatchColor = (value: string) =>
    highlightUtil.getHighlightValue(value).color;

  const renderSwatches = (current: string, onPick: (value: string) => void) => (
    <div className="open-reader-swatches">
      {BACKGROUNDS.map((color) => {
        const value = `background-${color}`;
        return (
          <button
            key={value}
            type="button"
            className="open-reader-swatch"
            style={{ background: color }}
            aria-label={`${t("Highlight")} ${color}`}
            aria-pressed={current === value}
            onClick={() => onPick(value)}
          />
        );
      })}
      {UNDERLINES.map((color) => {
        const value = `underline-${color}`;
        return (
          <button
            key={value}
            type="button"
            className="open-reader-swatch open-reader-swatch--line"
            style={{ borderBottomColor: color }}
            aria-label={`${t("Underline")} ${color}`}
            aria-pressed={current === value}
            onClick={() => onPick(value)}
          />
        );
      })}
    </div>
  );

  const renderToc = (items: TocItem[], depth = 0): React.ReactNode => (
    <ul className="open-reader-toc-list">
      {items.map((item, index) => (
        <li key={`${depth}-${index}-${item.href}`}>
          <button
            type="button"
            className={
              "open-reader-toc-item" +
              (item.href === progress.tocHref ? " is-current" : "")
            }
            style={{ paddingInlineStart: 16 + depth * 16 }}
            aria-current={item.href === progress.tocHref ? "true" : undefined}
            onClick={() => goToHref(item.href)}
          >
            {item.label?.trim() || t("Untitled")}
          </button>
          {item.subitems?.length ? renderToc(item.subitems, depth + 1) : null}
        </li>
      ))}
    </ul>
  );

  const modeKey = isFixedLayout ? "pdfReaderMode" : "readerMode";
  const modes = isFixedLayout
    ? [
        { value: "single", label: "Single page" },
        { value: "double", label: "Two pages" },
      ]
    : [
        { value: "single", label: "Single page" },
        { value: "double", label: "Two pages" },
        { value: "scroll", label: "Scroll" },
      ];
  const fontOptions = FONT_OPTIONS.includes(settings.fontFamily)
    ? FONT_OPTIONS
    : [...FONT_OPTIONS, settings.fontFamily];
  const fontLabel = (font: string) =>
    font === ""
      ? t("Book's own font")
      : font === "serif"
        ? t("Serif")
        : font === "sans-serif"
          ? t("Sans-serif")
          : font === "monospace"
            ? t("Monospace")
            : font;

  return (
    <div
      className={
        "open-reader" + (isChromeVisible || panel ? " is-chrome-visible" : "")
      }
      style={
        {
          "--reader-bg": settings.backgroundColor,
          "--reader-fg": settings.textColor,
        } as React.CSSProperties
      }
    >
      <header className="open-reader-bar open-reader-top">
        <IconButton
          icon="chevron-left"
          label={t("Exit")}
          onClick={() => {
            savePosition();
            exitReader();
          }}
        />
        <div className="open-reader-title" title={title}>
          <span className="open-reader-title-book">{title}</span>
          {progress.chapter && (
            <span className="open-reader-title-chapter">
              {progress.chapter}
            </span>
          )}
        </div>
        <span className="open-reader-badge" title={t("New reader (preview)")}>
          {t("Preview")}
        </span>
        <IconButton
          icon="list"
          label={t("Contents")}
          active={panel === "toc"}
          disabled={status !== "ready"}
          onClick={() => {
            if (panel !== "toc" && !toc.length) setTocTab("highlights");
            setPanel(panel === "toc" ? null : "toc");
          }}
        />
        <IconButton
          icon="settings"
          label={t("Reading options")}
          active={panel === "settings"}
          onClick={() => setPanel(panel === "settings" ? null : "settings")}
        />
      </header>

      <main className="open-reader-stage">
        <div
          ref={hostRef}
          className="open-reader-host"
          onClick={(e) => onPageClickRef.current(e.nativeEvent)}
        />
        {status === "loading" && (
          <div className="open-reader-message" role="status">
            {t("Loading")}…
          </div>
        )}
        {status === "error" && (
          <div className="open-reader-message" role="alert">
            <p>{t("This book could not be opened in the new reader.")}</p>
            <p className="open-reader-error">{error}</p>
          </div>
        )}
        {status === "ready" && (
          <>
            <button
              type="button"
              className="open-reader-turn open-reader-turn--left"
              aria-label={t("Previous page")}
              onClick={() => turn("left")}
            />
            <button
              type="button"
              className="open-reader-turn open-reader-turn--right"
              aria-label={t("Next page")}
              onClick={() => turn("right")}
            />
          </>
        )}
      </main>

      <footer className="open-reader-bar open-reader-bottom">
        <span className="open-reader-percent">
          {Math.round(progress.fraction * 100)}%
        </span>
        <input
          type="range"
          className="open-reader-slider"
          aria-label={t("Reading progress")}
          min={0}
          max={1000}
          value={Math.round(progress.fraction * 1000)}
          onChange={(e) =>
            setProgress((p) => ({
              ...p,
              fraction: Number(e.target.value) / 1000,
            }))
          }
          onPointerUp={(e) =>
            viewRef.current?.goToFraction(
              Number((e.target as HTMLInputElement).value) / 1000
            )
          }
          onKeyUp={(e) =>
            viewRef.current?.goToFraction(
              Number((e.target as HTMLInputElement).value) / 1000
            )
          }
        />
        <span
          className="open-reader-page"
          title={isFixedLayout ? t("Page") : t("Page in this chapter")}
        >
          {progress.page}
        </span>
      </footer>

      {panel === "toc" && (
        <aside
          className="open-reader-panel open-reader-panel--left"
          aria-label={t("Contents")}
        >
          <div className="open-reader-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tocTab === "contents"}
              onClick={() => setTocTab("contents")}
            >
              {t("Contents")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tocTab === "highlights"}
              onClick={() => setTocTab("highlights")}
            >
              {t("Highlights")}
              {sortedNotes.length ? ` (${sortedNotes.length})` : ""}
            </button>
          </div>
          {tocTab === "contents" ? (
            <nav className="open-reader-panel-body" role="tabpanel">
              {toc.length ? (
                renderToc(toc)
              ) : (
                <p className="open-reader-empty">{t("No contents")}</p>
              )}
            </nav>
          ) : (
            <div className="open-reader-panel-body" role="tabpanel">
              {sortedNotes.length ? (
                <ul className="open-reader-toc-list">
                  {sortedNotes.map((note) => (
                    <li key={note.key}>
                      <button
                        type="button"
                        className="open-reader-note-item"
                        onClick={async () => {
                          setPanel(null);
                          await annotations?.goTo(note);
                        }}
                      >
                        <span
                          className="open-reader-note-mark"
                          style={{ background: swatchColor(note.color) }}
                          aria-hidden="true"
                        />
                        <span className="open-reader-note-body">
                          <span className="open-reader-note-quote">
                            {note.text}
                          </span>
                          {note.notes && (
                            <span className="open-reader-note-comment">
                              {plainNote(note)}
                            </span>
                          )}
                          {note.chapter && (
                            <span className="open-reader-note-chapter">
                              {note.chapter}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="open-reader-empty">
                  {annotations?.canHighlight
                    ? t("Select text in the book to highlight it.")
                    : t("No highlights yet")}
                </p>
              )}
            </div>
          )}
        </aside>
      )}

      {selection && (
        <div
          className="open-reader-selection-menu"
          role="toolbar"
          aria-label={t("Selected text")}
          style={{
            left: Math.min(
              Math.max(selection.x - 150, 8),
              window.innerWidth - 308
            ),
            top:
              selection.top - 60 > 8
                ? selection.top - 60
                : selection.bottom + 8,
          }}
        >
          {annotations?.canHighlight && (
            <>
              {BACKGROUNDS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="open-reader-swatch"
                  style={{ background: color }}
                  aria-label={`${t("Highlight")} ${color}`}
                  onClick={() => highlightSelection(`background-${color}`)}
                />
              ))}
              <button type="button" onClick={noteSelection}>
                {t("Note")}
              </button>
            </>
          )}
          <button type="button" onClick={copySelection}>
            {t("Copy")}
          </button>
        </div>
      )}

      {editor && (
        <div
          className="open-reader-note-editor"
          role="dialog"
          aria-label={t("Note")}
        >
          <blockquote className="open-reader-note-quote">
            {editor.text}
          </blockquote>
          <textarea
            aria-label={t("Note")}
            placeholder={t("Add a note")}
            value={editor.notes}
            autoFocus
            onChange={(e) => setEditor({ ...editor, notes: e.target.value })}
          />
          {renderSwatches(editor.color, (color) =>
            setEditor({ ...editor, color })
          )}
          <div className="open-reader-note-actions">
            {editor.note && (
              <button
                type="button"
                className="is-danger"
                onClick={deleteEditorNote}
              >
                {t("Delete")}
              </button>
            )}
            <span className="open-reader-spacer" />
            <button type="button" onClick={() => setEditor(null)}>
              {t("Cancel")}
            </button>
            <button type="button" className="is-primary" onClick={saveEditor}>
              {t("Save")}
            </button>
          </div>
        </div>
      )}

      {panel === "settings" && (
        <aside
          className="open-reader-panel open-reader-panel--right"
          aria-label={t("Reading options")}
        >
          <h2 className="open-reader-panel-title">{t("Reading options")}</h2>
          <div className="open-reader-panel-body open-reader-settings">
            <fieldset>
              <legend>{t("Theme")}</legend>
              <div className="open-reader-segmented">
                {readingThemes.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={
                      settings.backgroundColor === theme.backgroundColor
                    }
                    style={{
                      background: theme.backgroundColor,
                      color: theme.textColor,
                    }}
                    onClick={() => changeTheme(theme)}
                  >
                    {t(theme.title)}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>{t("Page layout")}</legend>
              <div className="open-reader-segmented">
                {modes.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    aria-pressed={settings[modeKey] === mode.value}
                    onClick={() => changeSetting(modeKey, mode.value)}
                  >
                    {t(mode.label)}
                  </button>
                ))}
              </div>
            </fieldset>

            {!isFixedLayout && (
              <>
                <fieldset>
                  <legend>{t("Font size")}</legend>
                  <div className="open-reader-stepper">
                    <button
                      type="button"
                      aria-label={t("Smaller text")}
                      onClick={() =>
                        changeSetting(
                          "fontSize",
                          Math.max(13, settings.fontSize - 1)
                        )
                      }
                    >
                      A−
                    </button>
                    <output aria-live="polite">{settings.fontSize}px</output>
                    <button
                      type="button"
                      aria-label={t("Larger text")}
                      onClick={() =>
                        changeSetting(
                          "fontSize",
                          Math.min(80, settings.fontSize + 1)
                        )
                      }
                    >
                      A+
                    </button>
                  </div>
                </fieldset>

                <label className="open-reader-field">
                  <span>{t("Font")}</span>
                  <select
                    value={settings.fontFamily}
                    onChange={(e) =>
                      changeSetting("fontFamily", e.target.value)
                    }
                  >
                    {fontOptions.map((font) => (
                      <option key={font} value={font}>
                        {fontLabel(font)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="open-reader-field">
                  <span>{t("Line height")}</span>
                  <select
                    value={String(settings.lineHeight)}
                    onChange={(e) =>
                      changeSetting("lineHeight", Number(e.target.value))
                    }
                  >
                    {LINE_HEIGHTS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="open-reader-field">
                  <span>{t("Text align")}</span>
                  <select
                    value={settings.textAlign}
                    onChange={(e) => changeSetting("textAlign", e.target.value)}
                  >
                    <option value="">{t("Default")}</option>
                    <option value="left">{t("Left")}</option>
                    <option value="justify">{t("Justify")}</option>
                  </select>
                </label>

                <label className="open-reader-field">
                  <span>{t("Margin")}</span>
                  <input
                    type="range"
                    min={-40}
                    max={80}
                    step={4}
                    value={settings.margin}
                    onChange={(e) =>
                      changeSetting("margin", Number(e.target.value))
                    }
                  />
                </label>
              </>
            )}
            <p className="open-reader-note">
              {t(
                "Search and read aloud are not in the new reader yet. Turn it off in Settings to use them."
              )}
            </p>
          </div>
        </aside>
      )}
    </div>
  );
};

export default OpenReader;
