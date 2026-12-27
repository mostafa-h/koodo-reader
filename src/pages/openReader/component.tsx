/**
 * The open reader: shows EPUB, MOBI/AZW, FB2, CBZ and PDF with
 * foliate-js's <foliate-view> and pdf.js, instead of Koodo's closed engine.
 *
 * Covers reading, page turning, contents, progress, the main text and theme
 * settings, highlights and notes (shared with the old reader), search, read
 * aloud, and Ask AI for selected text. What is
 * still missing is listed in docs/ROADMAP.md (stage 4).
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import "./openReader.css";
import Book from "../../models/Book";
import type Note from "../../models/Note";
import Bookmark from "../../models/Bookmark";
import BookUtil from "../../utils/file/bookUtil";
import { isTauri } from "../../utils/opds/httpFetch";
import { openInUserBrowser } from "../../utils/desktop/externalLinks";
import DatabaseService from "../../utils/storage/databaseService";
import {
  CollectionUtil,
  ConfigService,
  ReadingTimeUtil,
} from "../../utils/core";
import { getPdfPassword } from "../../utils/reader/bookKind";
import { getTextRules } from "../../utils/reader/textRules";
import TTSUtil from "../../utils/reader/ttsUtil";
import { useAppStore } from "../../store/useAppStore";
import { createReadingPlatform } from "../../utils/reader/readingPlatform";
import { readShortcuts } from "../../utils/reader/shortcuts";
import {
  endOwnFullscreen,
  leaveFullscreen,
  toggleFullscreen,
} from "../../utils/desktop/fullscreen";
import type { ShortcutAction } from "../../constants/shortcuts";
import { useLatest } from "../../utils/hooks/useLatest";
import { KeepAwake } from "../../utils/mobile/keepAwake";
import { readingThemes } from "../../constants/readingThemes";
import { APP_NAME } from "../../constants/brand";
import { IconButton, type IconName } from "../../components/ui";
import SwitchRow from "../../components/readerSettings/switchRow";
import {
  CUSTOM_THEMES_KEY,
  newThemeName,
  readCustomThemes,
  THEME_ID_KEY,
  toHex,
  toRgba,
  type CustomTheme,
} from "../../engine/reader/customTheme";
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
  cleanText,
  findLegacyBlock,
  legacyPositionAt,
  rangeAtStart,
} from "../../engine/reader/legacy";
import {
  resetSystemBarColor,
  setSystemBarColor,
} from "../../utils/mobile/systemBars";
import { Annotations, highlightUtil, type PageSelection } from "./annotations";
import MarkPicker from "../../components/markPicker";
import {
  canAnimateTurns,
  isAnimatedByDefault,
  PageTurner,
  type PageTurnPlan,
} from "./pageTurn";
import { wordsOnPage } from "./pageWords";
import { TURN_EFFECTS } from "./turnEffects";
import { PageSwipe } from "./pageSwipe";
import { OptionRow, OptionSection, Segmented, SliderRow } from "./optionRow";
import ScrubField from "./scrubField";
import SelectionBar, { type BarAction } from "./selectionBar";
import {
  isOnSelection,
  readSelection,
  selectionIn,
  type SelectionPlace,
} from "./selection";
import { focusOf, readKey } from "./shortcutKeys";
import { MARKS, marksFor, textMarkCSS, type MarkStyle } from "./textMarks";
import {
  chosenVoice,
  ReadAloud,
  voiceOptions,
  type ReadAloudState,
  type VoiceOption,
} from "./readAloud";
import { SPEECH_RATES, speechRate } from "../../engine/reader/speech";
import ProgressBar from "./progressBar";
import {
  pageSegments,
  sectionSegments,
  segmentAt,
  type Segment,
} from "../../engine/reader/progressMap";
import {
  BUTTONS_IDLE_MS,
  MoveWatcher,
  DISPLAY_KEYS,
  PAGE_TURNS,
  type PageTurnStyle,
  loadDisplay,
  storedDisplayValue,
  tapSide,
  WheelPager,
  type DisplayOptions,
} from "../../engine/reader/display";
import { bookmarkStart, isOnPage, makeBookmark } from "./bookmarks";
import { customFonts, loadFontInto, type FontOption } from "./fonts";
import FontPicker from "./fontPicker";
import CustomThemePanel from "./customThemePanel";
import { vexComfirmAsync } from "../../utils/ui/dialogs";
import {
  BUNDLED_READING_FONT,
  BUNDLED_READING_FONT_LABEL,
} from "../../utils/reader/readingDefaults";
import AskAI, {
  closeAskAI,
  openAskAI,
  useCanAskAI,
  useIsAskAIDocked,
  useIsAskAIOpen,
} from "./askAI";

declare var window: any;

type Panel = "toc" | "search" | "settings" | "goto" | null;

interface SearchHit {
  cfi: string;
  excerpt: { pre: string; match: string; post: string };
}
interface SearchGroup {
  label: string;
  subitems: SearchHit[];
}
interface SearchStatus {
  state: "idle" | "searching" | "done" | "error";
  progress: number;
}
/** At most this many results are listed. */
const SEARCH_LIMIT = 1000;
type TocTab = "contents" | "highlights" | "bookmarks";

/** How far the up and down keys scroll (px). */
const SCROLL_STEP_PX = 80;

const TURN_LABELS: Record<PageTurnStyle, string> = {
  curl: "Page turn: paper",
  cover: "Page turn: cover",
  slide: "Page turn: slide",
  fade: "Page turn: fade",
  words: "Page turn: words",
  randomWords: "Page turn: random words",
  depth: "Page turn: depth",
  none: "Page turn: none",
};

/** Whether the book scrolls instead of turning pages. */
const isScrolling = (view: any) =>
  !view.isFixedLayout && view.renderer?.getAttribute?.("flow") === "scrolled";

/** Where a click is in the window; clicks in a book page count from its frame. */
const windowX = (event: MouseEvent, doc: Document) => {
  const frame = doc.defaultView?.frameElement as HTMLElement | null;
  if (doc === document || !frame) return event.clientX;
  const box = frame.getBoundingClientRect();
  return box.left + event.clientX * (box.width / (frame.offsetWidth || 1));
};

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
  /** Page in the chapter, "3 / 12". */
  page: string;
  /** Page in the whole book, "37 / 912". */
  bookPage: string;
  bookPageAt: number;
  bookPageTotal: number;
  /** Minutes left in the chapter, estimated from its length. */
  minutesLeft?: number;
  tocHref: string;
}

/** Where the text is, across the window (px from the reader's left). */
interface TextBox {
  left: number;
  width: number;
}

/** A contents entry, for the chapter buttons and Go to. */
interface Chapter {
  href: string;
  label: string;
  depth: number;
  /** Section (reflowable) or page (fixed layout) it starts in. */
  index: number;
}

/** Below this width the contents panel cannot stay open beside the text. */
const DOCK_MIN_WIDTH = 900;

const flattenToc = (
  items: TocItem[] = [],
  depth = 0
): (TocItem & {
  depth: number;
})[] =>
  items.flatMap((item) => [
    { ...item, depth },
    ...flattenToc(item.subitems ?? [], depth + 1),
  ]);

const FONT_OPTIONS = [
  "",
  BUNDLED_READING_FONT,
  "serif",
  "sans-serif",
  "monospace",
];
const collectionUtil = new CollectionUtil(ConfigService);

/** Selecting text doesn't bring up the bar; a right click on it does. */
const isBarOnDemand = () =>
  ConfigService.getReaderConfig("isDisablePopup") === "yes";
/** The mark chosen last, as "style-#color". */
const LAST_MARK_KEY = "openReaderLastMark";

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
  // The text is looked for in the stored chapter first, then in the others,
  // nearest first: the old reader splits some formats (TXT, Markdown,
  // HTML, DOCX) into chapters differently. The search gives up after a
  // moment, so a large book still opens quickly.
  const wanted = cleanText(start.text);
  const order = sections
    .map((_: any, i: number) => i)
    .sort((a: number, b: number) => Math.abs(a - index) - Math.abs(b - index));
  const until = Date.now() + 1500;
  for (const i of order) {
    if (i !== index && Date.now() > until) break;
    const doc: Document | undefined = await sections[i]?.createDocument?.();
    if (!doc?.body) continue;
    const all = (doc.body.textContent || "")
      .replace(/(\r\n|\n|\r|\t)/gm, "")
      .replace(/[=\-_+]/g, "");
    if (!all.includes(wanted)) continue;
    const block = findLegacyBlock(
      doc.body,
      i === index ? start : { text: start.text }
    );
    return block
      ? view.goTo(view.getCFI(i, rangeAtStart(doc, block)))
      : view.goTo(i);
  }
  // Not found: the old reader's block count in the stored chapter.
  const doc: Document | undefined = await sections[index]?.createDocument?.();
  const block = doc?.body ? findLegacyBlock(doc.body, start) : null;
  if (!doc || !block) return view.goTo(index);
  return view.goTo(view.getCFI(index, rangeAtStart(doc, block)));
};

/** Opens a stored position (a record or a bookmark). */
const goToStart = async (view: any, start: StartLocation) => {
  if (start.kind === "cfi") await view.goTo(start.cfi);
  else if (start.kind === "legacy") await goToLegacy(view, start);
  else if (start.kind === "fraction") await view.goToFraction(start.fraction);
  else await view.goTo(0);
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
  if (isTauri()) {
    // The reader shares the app's only window: closing it would quit the app.
    if (BookUtil.openedInWindow) {
      BookUtil.openedInWindow = false;
      window.history.back();
    } else {
      window.location.hash = "#/manager/home";
    }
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
  const turnerRef = useRef(new PageTurner());
  const awakeRef = useRef<KeepAwake | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerRef = useRef<ReadingTimeUtil | null>(null);
  const annotationsRef = useRef<Annotations | null>(null);
  const annotationClickRef = useRef(0);
  const selectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRunRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const leftToolsRef = useRef<HTMLDivElement>(null);
  const rightToolsRef = useRef<HTMLDivElement>(null);
  const segmentsRef = useRef<Segment[]>([]);
  const segmentLabelsRef = useRef(new Map<number, string>());
  /** First page of each chapter of a fixed-layout book, by segment. */
  const segmentPagesRef = useRef<number[]>([]);
  const readAloudRef = useRef<ReadAloud | null>(null);
  const chaptersRef = useRef<Chapter[]>([]);
  const wheelRef = useRef(new WheelPager());
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shortcutsRef = useRef(readShortcuts());
  const searchFieldRef = useRef<HTMLInputElement>(null);
  /** Text is selected, whether the bar shows or not. */
  const hasSelectionRef = useRef(false);

  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [toc, setToc] = useState<TocItem[]>([]);
  const [isFixedLayout, setFixedLayout] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [display, setDisplay] = useState<DisplayOptions>(() =>
    loadDisplay(
      (k) => ConfigService.getReaderConfig(k),
      isAnimatedByDefault() ? "curl" : "none"
    )
  );
  /** The mouse moved or a finger dragged a moment ago. */
  const [isActive, setActive] = useState(true);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [gotoPage, setGotoPage] = useState("");
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  /** Keys of the bookmarks on the page shown. */
  const [pageBookmarks, setPageBookmarks] = useState<string[]>([]);
  const [fonts] = useState<FontOption[]>(customFonts);
  const [customThemes, setCustomThemes] = useState<CustomTheme[]>(() =>
    readCustomThemes((name) => ConfigService.getReaderConfig(name))
  );
  const customThemesRef = useRef(customThemes);
  const [settings, setSettings] = useState(settingsRef.current);
  const [tocTab, setTocTab] = useState<TocTab>("contents");
  const [selection, setSelection] = useState<SelectionPlace | null>(null);
  const [editor, setEditor] = useState<NoteEditor | null>(null);
  const [, setNotesVersion] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchGroups, setSearchGroups] = useState<SearchGroup[]>([]);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>({
    state: "idle",
    progress: 0,
  });
  const [speech, setSpeech] = useState<ReadAloudState>("idle");
  const [isSpeechBar, setSpeechBar] = useState(false);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [voice, setVoice] = useState<VoiceOption | null>(null);
  const [rate, setRate] = useState(() =>
    speechRate(ConfigService.getReaderConfig("voiceSpeed"))
  );
  const [sectionIndex, setSectionIndex] = useState(0);
  // Without an AI model the Ask AI button stays away.
  const canAskAI = useCanAskAI();
  const isToolOpen = useIsAskAIOpen();
  // Ask AI pinned to the right takes that side of the window.
  const isToolDocked = useIsAskAIDocked();
  const [progress, setProgress] = useState<Progress>({
    fraction: 0,
    chapter: "",
    page: "",
    bookPage: "",
    bookPageAt: 0,
    bookPageTotal: 0,
    tocHref: "",
  });
  const [segments, setSegments] = useState<Segment[]>([]);
  const [textBox, setTextBox] = useState<TextBox | null>(null);
  const [isHeadCrowded, setHeadCrowded] = useState(false);
  const [isTocLocked, setTocLocked] = useState(
    () => ConfigService.getReaderConfig("isNavLocked") === "yes"
  );
  const [isWide, setWide] = useState(() => window.innerWidth >= DOCK_MIN_WIDTH);
  const isTocDocked = isTocLocked && isWide && status === "ready";
  const buttonsOnDemand = display.focus || display.buttons === "auto";
  const isChromeVisible = !buttonsOnDemand || isActive || !!panel;
  // With the buttons always shown, a title that would run under them goes
  // on a second row instead. Distraction-free, that row floats over the text,
  // so the text keeps its place.
  const isHeadFloating = isHeadCrowded && display.focus;
  const isHeadBelow = isHeadCrowded && !buttonsOnDemand;

  // The window's title bar lies over this page: it takes the page's text
  // colour and hides with the buttons.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--titlebar-fg", settings.textColor);
    root.toggleAttribute("data-titlebar-quiet", !isChromeVisible);
    return () => {
      root.style.removeProperty("--titlebar-fg");
      root.removeAttribute("data-titlebar-quiet");
    };
  }, [settings.textColor, isChromeVisible]);

  // On Android the page runs up behind the clock and battery.
  useEffect(() => {
    setSystemBarColor(settings.backgroundColor);
    return resetSystemBarColor;
  }, [settings.backgroundColor]);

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
    view.renderer.setStyles?.(`${bookCSS(s)}\n${textMarkCSS}`);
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

  /** Shows the bar for the selection in a page, if any. */
  const checkSelection = useCallback((doc: Document, index: number) => {
    const found = readSelection(doc, index);
    hasSelectionRef.current = !!found;
    if (!isBarOnDemand()) setSelection(found);
    // The bar goes with the text it was asked for.
    else
      setSelection((shown) =>
        shown && found && shown.text === found.text ? shown : null
      );
  }, []);

  /** The bar in place of the browser's menu, where text doesn't bring it up. */
  const onContextMenu = useCallback(
    (event: MouseEvent, doc: Document, index: number) => {
      if (!isBarOnDemand()) return;
      const found = readSelection(doc, index);
      if (!found || !isOnSelection(found, event.clientX, event.clientY)) return;
      event.preventDefault();
      setSelection(found);
    },
    []
  );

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

  /**
   * Finds where the text is, so the title, page numbers and progress bar
   * line up with it, and whether the title would run under the buttons.
   */
  const measureLayout = useCallback(() => {
    const root = rootRef.current;
    const view = viewRef.current;
    if (!root || !view?.renderer) return;
    const origin = root.getBoundingClientRect();
    let box: { left: number; right: number } | null = null;
    if (view.isFixedLayout) {
      for (const c of view.renderer.getContents?.() ?? []) {
        const r = (
          c.doc?.defaultView?.frameElement as HTMLElement | null
        )?.getBoundingClientRect();
        if (!r || r.width < 1) continue;
        box = box
          ? {
              left: Math.min(box.left, r.left),
              right: Math.max(box.right, r.right),
            }
          : { left: r.left, right: r.right };
      }
    } else {
      const r: DOMRect | undefined = view.renderer.textBox;
      if (r && r.width > 0) box = { left: r.left, right: r.right };
    }
    if (!box) return;
    // Keep inside the window, with a little room at the edges.
    const left = Math.max(box.left - origin.left, 12);
    const right = Math.min(box.right - origin.left, origin.width - 12);
    const next = { left, width: Math.max(0, right - left) };
    setTextBox((prev) =>
      prev &&
      Math.abs(prev.left - next.left) < 1 &&
      Math.abs(prev.width - next.width) < 1
        ? prev
        : next
    );
    const leftTools = leftToolsRef.current?.getBoundingClientRect();
    const rightTools = rightToolsRef.current?.getBoundingClientRect();
    setHeadCrowded(
      (!!leftTools && left + origin.left < leftTools.right + 8) ||
        (!!rightTools && right + origin.left > rightTools.left - 8)
    );
  }, []);
  const measureSoon = useCallback(() => {
    requestAnimationFrame(measureLayout);
    setTimeout(measureLayout, 350);
  }, [measureLayout]);

  const onRelocate = useCallback(
    (event: CustomEvent) => {
      const detail = event.detail;
      lastDetailRef.current = detail;
      if (Number.isFinite(detail.section?.current))
        setSectionIndex(detail.section.current);
      const view = viewRef.current;
      const total = view?.book?.sections?.length ?? 0;
      const fraction = Number.isFinite(detail.fraction) ? detail.fraction : 0;
      let page = "";
      let bookPage = "";
      let bookPageAt = 0;
      let bookPageTotal = 0;
      if (view?.isFixedLayout) {
        const at = detail.section?.current ?? 0;
        bookPage = `${at + 1} / ${total}`;
        bookPageAt = at + 1;
        bookPageTotal = total;
        // The page within its chapter, when the book has chapters.
        const starts = segmentPagesRef.current;
        if (starts.length > 1) {
          let i = 0;
          while (i + 1 < starts.length && starts[i + 1] <= at) i++;
          const end = starts[i + 1] ?? total;
          page = `${at - starts[i] + 1} / ${end - starts[i]}`;
        }
      } else {
        page = chapterPage(view?.renderer);
        const loc = detail.location;
        if (loc && Number.isFinite(loc.total) && loc.total > 0) {
          bookPageAt = Math.min(loc.current + 1, loc.total);
          bookPageTotal = loc.total;
          bookPage = `${bookPageAt} / ${bookPageTotal}`;
        }
      }
      const minutes = detail.time?.section;
      setProgress({
        fraction,
        chapter: chapterLabel(
          detail.tocItem?.label,
          bookRef.current?.name ?? ""
        ),
        page,
        bookPage,
        bookPageAt,
        bookPageTotal,
        minutesLeft:
          !view?.isFixedLayout && Number.isFinite(minutes)
            ? minutes
            : undefined,
        tocHref: detail.tocItem?.href ?? "",
      });
      measureSoon();
      awakeRef.current?.stay();
      if (!saveTimerRef.current) {
        saveTimerRef.current = setTimeout(savePosition, 800);
      }
    },
    [measureSoon, savePosition]
  );

  const effect =
    display.pageTurn !== "none" && canAnimateTurns()
      ? TURN_EFFECTS[display.pageTurn]
      : null;
  /** How the page turns with an effect, or null where it just changes. */
  const planTurn = (
    direction: "left" | "right" | "prev" | "next",
    isFromTop = false
  ): PageTurnPlan | null => {
    const view = viewRef.current;
    const stage = hostRef.current?.parentElement;
    // Panels and bars lie over the page; a turn would hide them.
    const isCovered = (!!panel && !isToolDocked) || isSpeechBar || !!editor;
    if (!view || !stage || !effect || isScrolling(view) || isCovered)
      return null;
    const isMirrored = view.book?.dir === "rtl";
    const isForward =
      direction === "next" || direction === (isMirrored ? "left" : "right");
    if (isForward ? view.renderer?.atEnd : view.renderer?.atStart) return null;
    const move = (forward: boolean) => () =>
      forward ? view.next() : view.prev();
    const needsWords =
      effect === TURN_EFFECTS.words || effect === TURN_EFFECTS.randomWords;
    return {
      stage,
      paper: settings.backgroundColor,
      effect,
      isForward,
      isMirrored,
      isFromTop,
      // The pages of PDFs and comics have a paper of their own.
      words:
        needsWords && !view.isFixedLayout
          ? () =>
              wordsOnPage(
                view.lastLocation?.range ?? null,
                stage.getBoundingClientRect()
              )
          : undefined,
      change: move(isForward),
      undo: move(!isForward),
      onEnd: () => view.renderer?.dropOld?.(),
    };
  };
  const planTurnRef = useLatest(planTurn);
  const canFollowRef = useLatest(!!effect?.follow);

  const turn = useCallback(
    (direction: "left" | "right" | "prev" | "next") => {
      const view = viewRef.current;
      if (!view) return;
      const plan = planTurnRef.current(direction);
      if (plan) void turnerRef.current.turn(plan);
      else if (direction === "left") view.goLeft();
      else if (direction === "right") view.goRight();
      else if (direction === "prev") view.prev();
      else view.next();
    },
    [planTurnRef]
  );

  /** A finger that takes the page along. */
  const swipe = useMemo(
    () =>
      new PageSwipe({
        isOn: (target) => {
          const view = viewRef.current;
          const isField = (target as Element | null)?.closest?.(
            "input, select, textarea, audio, video"
          );
          return (
            !!view &&
            !isField &&
            !isScrolling(view) &&
            (!!planTurnRef.current("next") || !!planTurnRef.current("prev"))
          );
        },
        canFollow: () => canFollowRef.current,
        turn,
        lift: (side, isFromTop) => {
          const plan = planTurnRef.current(side, isFromTop);
          return plan && turnerRef.current.begin(plan);
        },
        width: () => hostRef.current?.clientWidth ?? window.innerWidth,
        heightOf: (touch) => {
          const box = hostRef.current?.getBoundingClientRect();
          if (!box?.height) return 1;
          const frame = (touch.target as Node).ownerDocument?.defaultView
            ?.frameElement;
          const top = frame?.getBoundingClientRect().top ?? 0;
          return (touch.clientY + top - box.top) / box.height;
        },
      }),
    [canFollowRef, planTurnRef, turn]
  );

  /** Shows the buttons for a moment after the mouse moves or a drag. */
  const poke = useCallback(() => {
    setActive(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => setActive(false), BUTTONS_IDLE_MS);
  }, []);
  const moveWatcher = useMemo(() => new MoveWatcher(poke), [poke]);

  /** Up and down: a page, or a few lines when scrolling. */
  const stepVertically = useCallback(
    (direction: 1 | -1) => {
      const view = viewRef.current;
      if (view && isScrolling(view)) {
        if (direction > 0) view.next(SCROLL_STEP_PX);
        else view.prev(SCROLL_STEP_PX);
      } else turn(direction > 0 ? "next" : "prev");
    },
    [turn]
  );

  /** Goes to the next or previous contents entry (sections if none). */
  const goChapter = useCallback(async (direction: 1 | -1) => {
    const view = viewRef.current;
    if (!view) return;
    const detail: any = lastDetailRef.current;
    const list = chaptersRef.current;
    if (!list.length) {
      if (view.isFixedLayout) return;
      await (direction > 0
        ? view.renderer?.nextSection?.()
        : view.renderer?.prevSection?.());
      return;
    }
    const index = detail?.section?.current ?? 0;
    let at = detail?.tocItem?.href
      ? list.findIndex((c) => c.href === detail.tocItem.href)
      : -1;
    if (at < 0)
      at = list.reduce((found, c, i) => (c.index <= index ? i : found), -1);
    // Back goes to the start of this chapter first. Entries that open at
    // the same place are skipped.
    const candidates =
      direction > 0
        ? list.slice(at + 1)
        : [
            ...(at >= 0 ? [list[at]] : []),
            ...list.slice(0, Math.max(0, at)).reverse(),
          ];
    const before = detail?.cfi;
    for (const chapter of candidates.slice(0, 8)) {
      try {
        await view.goTo(chapter.href);
      } catch {
        continue;
      }
      if (lastDetailRef.current?.cfi !== before) return;
    }
  }, []);

  /** Closes what lies over the page. False when nothing did. */
  const closeOpen = (): boolean => {
    const hadAskAI = closeAskAI();
    // Selected text without its bar.
    const text =
      !selection && isBarOnDemand() ? selectionIn(viewRef.current) : null;
    text?.doc.getSelection()?.removeAllRanges();
    setPanel(null);
    setSelection(null);
    setEditor(null);
    return hadAskAI || !!(text || panel || selection || editor);
  };

  /** Marks the text like the last time. */
  const markAgain = (sel: PageSelection | null) => {
    const { styleType, color } = highlightUtil.getHighlightValue(
      ConfigService.getReaderConfig(LAST_MARK_KEY) ||
        highlightUtil.getNoteHighlightString()
    );
    const styles = marksFor(!!annotationsRef.current?.isPdf);
    const style = styleType as MarkStyle;
    if (styles.includes(style)) markSelection(sel, style, color);
    else markSelection(sel, "background", MARKS.background.colors[0][0]);
  };

  const leaveBook = () => {
    savePosition();
    exitReader();
  };

  /** AI models are added in the library's settings. */
  const addModel = () => {
    savePosition();
    BookUtil.openedInWindow = false;
    window.location.hash = "#/manager/home";
    const { handleSettingMode, handleSetting } = useAppStore.getState();
    handleSettingMode("ai");
    handleSetting(true);
  };

  /** After something over the page is closed; not every book has this. */
  const focusBook = () => viewRef.current?.renderer?.focusView?.();

  /** The panel at the left: opens a tab, changes to it, or closes it. */
  const toggleTab = (tab: TocTab) => {
    const isThere = panel === "toc" && tocTab === tab;
    setTocTab(tab);
    if (!isTocDocked) setPanel(isThere ? null : "toc");
  };

  const toggleToc = () => {
    if (isTocDocked) {
      toggleTocLock();
      return;
    }
    if (panel !== "toc" && !toc.length) setTocTab("highlights");
    setPanel(panel === "toc" ? null : "toc");
  };

  const openSearch = () => {
    setPanel("search");
    // A new field takes the focus by itself.
    searchFieldRef.current?.focus();
    searchFieldRef.current?.select();
  };

  const runShortcut = (action: ShortcutAction) => {
    const report = (error: unknown) =>
      console.error("Could not change to full screen", error);
    if (action === "toggleFullscreen") {
      toggleFullscreen().catch(report);
      return;
    }
    if (action === "exitReader") {
      leaveFullscreen()
        .catch((error) => {
          report(error);
          return false;
        })
        .then((wasFull) => {
          if (!wasFull) leaveBook();
        });
      return;
    }
    if (status !== "ready") return;
    const text = selectionIn(viewRef.current);
    const actions: Record<
      Exclude<ShortcutAction, "toggleFullscreen" | "exitReader">,
      () => unknown
    > = {
      nextPage: () => turn("next"),
      prevPage: () => turn("prev"),
      nextChapter: () => goChapter(1),
      prevChapter: () => goChapter(-1),
      searchInBook: openSearch,
      openLeftPanel: () => {
        if (panel !== "toc" && !isTocDocked) setTocTab("contents");
        toggleToc();
      },
      openRightPanel: () => setPanel(panel === "settings" ? null : "settings"),
      createBookmark: toggleBookmark,
      openToc: () => toggleTab("contents"),
      openBookmarkList: () => toggleTab("bookmarks"),
      openNoteList: () => toggleTab("highlights"),
      openHighlightList: () => toggleTab("highlights"),
      selectionNote: () => noteSelection(text),
      selectionHighlight: () => markAgain(text),
      selectionSpeak: () => readFrom(text),
      selectionSearch: () => searchSelection(text),
    };
    actions[action]();
  };

  const handleKey = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      // A question over the page has the keys.
      document.querySelector(".vex")
    )
      return;
    const meaning = readKey(
      {
        keyCode: event.keyCode,
        key: event.key,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey,
        repeat: event.repeat,
        altGraph: event.getModifierState("AltGraph"),
      },
      shortcutsRef.current,
      focusOf(event.target)
    );
    if (!meaning) return;
    if (meaning.kind === "step") stepVertically(meaning.direction);
    else if (meaning.kind === "action") runShortcut(meaning.action);
    else if (meaning.kind === "escape" && !closeOpen()) {
      if (!meaning.action) return;
      runShortcut(meaning.action);
    }
    event.preventDefault();
  };
  const handleKeyRef = useLatest(handleKey);
  /** The same function for as long as the book is open. */
  const onKey = useCallback(
    (event: KeyboardEvent) => handleKeyRef.current(event),
    [handleKeyRef]
  );

  /**
   * Clicks on the page open highlights and notes and close open panels.
   * Only a finger's tap turns the page: the right side goes right, the left
   * side left. Clicks come from inside a book
   * page, or from the margins around it.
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
      if (
        (event.target as Element).closest?.(
          "a[href], button, input, select, textarea, summary, audio, video"
        )
      )
        return;
      if (panel) {
        setPanel(null);
        return;
      }
      // This tap only lets go of the selected text.
      if (selection) return;
      if (hasSelectionRef.current) {
        hasSelectionRef.current = false;
        return;
      }
      const host = hostRef.current;
      if (!moveWatcher.isTouch() || !host) return;
      const side = tapSide(windowX(event, doc), host.getBoundingClientRect());
      if (side) turn(side);
    },
    [editor, moveWatcher, openNote, panel, selection, turn]
  );
  const onPageClickRef = useRef(onPageClick);
  onPageClickRef.current = onPageClick;

  /** The mouse wheel or a trackpad swipe turns pages, unless scrolling. */
  const onWheel = useCallback(
    (event: WheelEvent) => {
      const view = viewRef.current;
      if (!view || event.ctrlKey) return;
      if (isScrolling(view)) return;
      const direction = wheelRef.current.push(
        event.deltaX,
        event.deltaY,
        event.deltaMode,
        Date.now()
      );
      if (direction) turn(direction > 0 ? "next" : "prev");
    },
    [turn]
  );
  const onWheelRef = useRef(onWheel);
  onWheelRef.current = onWheel;

  const goToPage = async (value: string) => {
    const view = viewRef.current;
    const n = parseInt(value, 10);
    if (!view || !Number.isFinite(n)) return;
    const total = progress.bookPageTotal;
    if (!total) return;
    const page = Math.min(Math.max(n, 1), total);
    setPanel(null);
    if (view.isFixedLayout) await view.goTo(page - 1);
    else await view.goToFraction((page - 1) / total);
  };

  /** Splits the book into chapters for the progress bar. */
  const buildSegments = useCallback(
    async (view: any, toc: TocItem[]) => {
      const sections: any[] = view.book?.sections ?? [];
      const bookName = bookRef.current?.name ?? "";
      const labels = new Map<number, string>();
      // The first contents entry that points into each section or page.
      const firstLabel = new Map<number, string>();
      const list: Chapter[] = [];
      const seen = new Set<string>();
      for (const item of flattenToc(toc)) {
        if (!item.href || seen.has(item.href)) continue;
        seen.add(item.href);
        try {
          const index = (await view.resolveNavigation(item.href))?.index;
          if (!Number.isInteger(index)) continue;
          list.push({
            href: item.href,
            label: item.label?.trim() || t("Untitled"),
            depth: item.depth,
            index,
          });
          const label = chapterLabel(item.label, bookName);
          if (label && !firstLabel.has(index)) firstLabel.set(index, label);
        } catch {
          // An entry that points nowhere is left out.
        }
      }
      chaptersRef.current = list;
      setChapters(list);
      let segs: Segment[];
      if (view.isFixedLayout) {
        const starts = [...firstLabel.keys()].sort((a, b) => a - b);
        segs = pageSegments(starts, sections.length);
        const pages = segs.map((seg) =>
          Math.round(seg.start * sections.length)
        );
        segmentPagesRef.current = pages;
        segs.forEach((seg, i) =>
          labels.set(seg.index, firstLabel.get(pages[i]) ?? "")
        );
      } else {
        segs = sectionSegments(sections);
        segmentPagesRef.current = [];
        let last = "";
        let next = 0;
        const ordered = [...firstLabel.entries()].sort((a, b) => a[0] - b[0]);
        for (const seg of segs) {
          while (next < ordered.length && ordered[next][0] <= seg.index)
            last = ordered[next++][1];
          labels.set(seg.index, last);
        }
      }
      segmentsRef.current = segs;
      segmentLabelsRef.current = labels;
      setSegments(segs);
    },
    [t]
  );

  /** Builds a foliate-js book and shows it, then goes to `target`. */
  const showBook = useCallback(
    async (target?: string) => {
      const book = bookRef.current;
      const data = dataRef.current;
      const host = hostRef.current;
      if (!book || !data || !host) return;
      readAloudRef.current?.stop();
      searchRunRef.current++;
      setSearchGroups([]);
      setSearchStatus({ state: "idle", progress: 0 });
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
          : await openBook(data, `${book.name}.${format}`, {
              charset: book.charset,
            });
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
      readAloudRef.current = new ReadAloud(view, setSpeech, (reason) =>
        toast.error(
          reason === "voice"
            ? t("Could not read aloud with this voice")
            : reason === "text"
              ? t("There is no text to read here")
              : t("Audio loading failed, stopped playback")
        )
      );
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
        loadFontInto(doc, settingsRef.current.fontFamily).catch((err) =>
          console.error("Could not load the font", err)
        );
        doc.addEventListener("click", (e) => onPageClickRef.current(e));
        doc.addEventListener("wheel", (e) => onWheelRef.current(e), {
          passive: true,
        });
        doc.addEventListener("contextmenu", (e) =>
          onContextMenu(e, doc, index)
        );
        moveWatcher.watch(doc);
        swipe.watch(doc);
        doc.addEventListener("touchstart", () => awakeRef.current?.stay(), {
          passive: true,
        });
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
          if (isTauri()) void openInUserBrowser(href);
          else window.open(href, "_blank", "noopener,noreferrer");
        }
      });
      await view.open(foliateBook);
      setFixedLayout(!!view.isFixedLayout);
      setToc((foliateBook.toc as TocItem[]) ?? []);
      applyLayout(view, settingsRef.current);
      await buildSegments(view, (foliateBook.toc as TocItem[]) ?? []);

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
      buildSegments,
      checkSelection,
      key,
      onContextMenu,
      onKey,
      onRelocate,
      openNote,
      t,
    ]
  );

  useEffect(() => {
    let cancelled = false;
    const closeBook = () => {
      viewRef.current?.close?.();
      viewRef.current?.remove();
      foliateRef.current?.destroy?.();
    };
    const run = async () => {
      try {
        const book: Book | null = await DatabaseService.getRecord(key, "books");
        if (cancelled) return;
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
        const data = await BookUtil.fetchBook(key, book.format);
        if (!data?.byteLength) {
          throw new Error(t("Book not exists"));
        }
        dataRef.current = data;
        if (cancelled) return;
        DatabaseService.getRecordsByBookKey(key, "bookmarks")
          .then((list: Bookmark[]) => !cancelled && setBookmarks(list ?? []))
          .catch((err: unknown) => console.error(err));
        await showBook();
        if (cancelled) {
          // The reader was left while the book was still loading.
          closeBook();
          return;
        }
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
    shortcutsRef.current = readShortcuts();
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
      endOwnFullscreen().catch((err) =>
        console.error("Could not leave full screen", err)
      );
      timerRef.current?.stop();
      readAloudRef.current?.stop();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", savePosition);
      closeBook();
      // The library may be shown next in this window.
      window.currentBookKey = "";
      document.title = APP_NAME;
    };
    // Runs once per book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Page turns with an effect take the finger's movements over from the
  // paginator.
  useEffect(() => {
    if (status !== "ready") return;
    viewRef.current?.renderer?.toggleAttribute("own-turns", !!effect);
  });
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // While a page turns, the browser shows pictures of it, and touches go to
    // what lies behind them.
    const isBehind = (event: Event) =>
      turnerRef.current.isRunning && !host.contains(event.target as Node);
    const isOnPage = (x: number, y: number) => {
      const box = host.getBoundingClientRect();
      return x > box.left && x < box.right && y > box.top && y < box.bottom;
    };
    const onClick = (event: MouseEvent) => {
      if (!isBehind(event) || !moveWatcher.isTouch()) return;
      if (!isOnPage(event.clientX, event.clientY)) return;
      const side = tapSide(event.clientX, host.getBoundingClientRect());
      if (side) turn(side);
    };
    document.addEventListener("click", onClick);
    const stopSwipe = swipe.watch(document, (event) => {
      const touch = event.changedTouches[0];
      return (
        host.contains(event.target as Node) ||
        (isBehind(event) && isOnPage(touch.clientX, touch.clientY))
      );
    });
    return () => {
      document.removeEventListener("click", onClick);
      stopSwipe();
    };
  }, [moveWatcher, swipe, turn]);

  useEffect(() => {
    if (status !== "ready" || !display.keepAwake) return;
    const awake = new KeepAwake();
    awakeRef.current = awake;
    return () => {
      awakeRef.current = null;
      awake.stop();
    };
  }, [status, display.keepAwake]);

  // The text moves when the window, the settings or the side panels change.
  useEffect(() => {
    const onResize = () => {
      setWide(window.innerWidth >= DOCK_MIN_WIDTH);
      measureSoon();
    };
    window.addEventListener("resize", onResize);
    const host = hostRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && host
        ? new ResizeObserver(() => measureSoon())
        : null;
    if (host) observer?.observe(host);
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [measureSoon]);
  useEffect(() => {
    measureSoon();
  }, [
    settings,
    display,
    isTocDocked,
    isToolDocked,
    isChromeVisible,
    isHeadBelow,
    measureSoon,
  ]);
  useEffect(() => {
    poke();
    const stopWatching = moveWatcher.watch(window);
    return () => {
      stopWatching();
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [poke, moveWatcher]);

  const toggleTocLock = () => {
    const locked = !isTocLocked;
    setTocLocked(locked);
    ConfigService.setReaderConfig("isNavLocked", locked ? "yes" : "no");
    if (locked) setPanel(null);
  };

  // Which bookmarks are on the page shown.
  useEffect(() => {
    let stale = false;
    const view = viewRef.current;
    if (!view || !bookmarks.length) {
      setPageBookmarks((prev) => (prev.length ? [] : prev));
      return;
    }
    Promise.all(
      bookmarks.map(async (bm) =>
        (await isOnPage(view, bookmarkStart(bm))) ? bm.key : null
      )
    ).then((keys) => {
      if (stale) return;
      const next = keys.filter((k): k is string => !!k);
      setPageBookmarks((prev) => (prev.join() === next.join() ? prev : next));
    });
    return () => {
      stale = true;
    };
  }, [bookmarks, progress]);

  const refreshBookmarks = async () => {
    const list: Bookmark[] =
      (await DatabaseService.getRecordsByBookKey(key, "bookmarks")) ?? [];
    setBookmarks(list);
    useAppStore.getState().handleFetchBookmarks();
  };

  /** Bookmarks the page shown, or removes its bookmarks. */
  const toggleBookmark = async () => {
    const view = viewRef.current;
    const detail = lastDetailRef.current as any;
    if (!view || !detail) return;
    try {
      if (pageBookmarks.length) {
        for (const k of pageBookmarks)
          await DatabaseService.deleteRecord(k, "bookmarks");
        toast.success(t("Bookmark removed"));
      } else {
        const record = nextRecord({}, detail, legacyFields(view, detail));
        const text =
          detail.range?.toString?.() ||
          (view.renderer?.getContents?.() ?? [])
            .map((c: any) => c.doc?.body?.innerText ?? "")
            .join(" ");
        await DatabaseService.saveRecord(
          makeBookmark(key, record, text, progress.chapter),
          "bookmarks"
        );
        toast.success(t("Bookmark added"));
      }
    } catch (err) {
      console.error(err);
      toast.error(t("Could not save the bookmark"));
    }
    await refreshBookmarks();
  };

  const deleteBookmark = async (bm: Bookmark) => {
    await DatabaseService.deleteRecord(bm.key, "bookmarks");
    await refreshBookmarks();
  };

  const goToBookmark = async (bm: Bookmark) => {
    const view = viewRef.current;
    if (!view) return;
    if (!isTocDocked) setPanel(null);
    try {
      await goToStart(view, bookmarkStart(bm));
    } catch (err) {
      console.error(err);
      toast.error(t("Wrong bookmark"));
    }
  };

  const changeDisplay = <K extends keyof DisplayOptions>(
    name: K,
    value: DisplayOptions[K]
  ) => {
    setDisplay((d) => ({ ...d, [name]: value }));
    ConfigService.setReaderConfig(
      DISPLAY_KEYS[name],
      storedDisplayValue(value)
    );
    if (name === "focus" && value && moveWatcher.isTouch()) {
      toast(
        t("Tap the left or right side to turn pages. Drag to show buttons."),
        {
          id: "distraction-free",
          duration: 5000,
        }
      );
    }
  };

  const openGoto = () => {
    setGotoPage(progress.bookPageAt ? String(progress.bookPageAt) : "");
    setPanel(panel === "goto" ? null : "goto");
  };

  const changeSetting = async <K extends keyof ReaderSettings>(
    name: K,
    value: ReaderSettings[K]
  ) => {
    const next = { ...settingsRef.current, [name]: value };
    settingsRef.current = next;
    setSettings(next);
    ConfigService.setReaderConfig(name, storedValue(name, value));
    const view = viewRef.current;
    if (name === "fontFamily") {
      await Promise.all(
        (view?.renderer?.getContents?.() ?? []).map((c: any) =>
          loadFontInto(c.doc, String(value)).catch(() => {})
        )
      );
    }
    if (name === "pdfReaderMode" && view?.isFixedLayout) {
      // Spreads are set when a fixed-layout book opens.
      await showBook(lastDetailRef.current?.cfi);
    } else {
      applyLayout(view, next);
    }
  };

  const changeTheme = (theme: {
    id: string;
    backgroundColor: string;
    textColor: string;
    custom?: CustomTheme;
  }) => {
    const next = {
      ...settingsRef.current,
      backgroundColor: theme.backgroundColor,
      textColor: theme.textColor,
      customTheme: theme.custom ?? null,
    };
    settingsRef.current = next;
    setSettings(next);
    ConfigService.setReaderConfig(THEME_ID_KEY, theme.id);
    ConfigService.setReaderConfig("backgroundColor", theme.backgroundColor);
    ConfigService.setReaderConfig("textColor", theme.textColor);
    applyLayout(viewRef.current, next);
    applyHighlightLook(viewRef.current, next);
  };

  const applyCustomTheme = (custom: CustomTheme) =>
    changeTheme({
      id: custom.id,
      backgroundColor: toRgba(custom.background),
      textColor: toRgba(custom.text),
      custom,
    });
  const saveCustomThemes = (list: CustomTheme[]) => {
    customThemesRef.current = list;
    setCustomThemes(list);
    ConfigService.setReaderConfig(CUSTOM_THEMES_KEY, JSON.stringify(list));
  };
  const changeCustomTheme = (custom: CustomTheme) => {
    // An edit can arrive just after another theme was chosen or this one was
    // deleted; it must not bring this one back.
    saveCustomThemes(
      customThemesRef.current.map((c) => (c.id === custom.id ? custom : c))
    );
    if (settingsRef.current.customTheme?.id === custom.id)
      applyCustomTheme(custom);
  };
  /** A new theme starts from the colours on screen. */
  const createCustomTheme = () => {
    const from = settings.customTheme;
    const custom: CustomTheme = {
      id: `custom-${Date.now()}`,
      name: newThemeName(t("My theme"), customThemesRef.current),
      background: toHex(settings.backgroundColor),
      text: toHex(settings.textColor),
      heading: from?.heading ?? "",
      link: from?.link ?? "",
    };
    saveCustomThemes([...customThemesRef.current, custom]);
    applyCustomTheme(custom);
  };
  const deleteCustomTheme = async (custom: CustomTheme) => {
    if (!(await vexComfirmAsync("Delete this theme?", "Delete"))) return;
    saveCustomThemes(customThemesRef.current.filter((c) => c.id !== custom.id));
    if (settingsRef.current.customTheme?.id === custom.id)
      changeTheme(readingThemes[0]);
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

  /** Adds, changes or removes a mark; the text stays selected for more. */
  const markSelection = async (
    sel: PageSelection | null,
    style: MarkStyle,
    color: string
  ) => {
    const annotations = annotationsRef.current;
    if (!sel || !annotations?.canHighlight) return;
    ConfigService.setReaderConfig(LAST_MARK_KEY, `${style}-${color}`);
    try {
      await annotations.toggle(sel, style, color, chapterInfo());
    } catch (err) {
      console.error(err);
      toast.error(t("Could not save the highlight"));
    }
  };

  const noteSelection = (sel: PageSelection | null) => {
    if (!sel || !annotationsRef.current?.canHighlight) return;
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

  /** The text of the open chapter, for Ask AI. */
  const screenText = useCallback(
    async () =>
      (viewRef.current?.renderer?.getContents?.() ?? [])
        .map((c: any) => c.doc?.body?.innerText ?? "")
        .join("\n")
        .trim(),
    []
  );

  // The selection stays while a text tool shows it, and goes when it closes.
  useEffect(() => {
    if (isToolOpen) return;
    for (const c of viewRef.current?.renderer?.getContents?.() ?? []) {
      const sel = c.doc?.getSelection?.();
      if (sel && !sel.isCollapsed) sel.removeAllRanges();
    }
  }, [isToolOpen]);

  const searchSelection = (sel: PageSelection | null) => {
    if (!sel) return;
    const query = sel.range.toString().replace(/\s+/g, " ").trim();
    clearSelection(sel);
    setPanel("search");
    setSearchQuery(query);
    runSearch(query);
  };

  const askAI = () => {
    const sel = selection;
    if (!sel) return;
    setSelection(null);
    openAskAI(sel.range);
  };

  const runSearch = async (query: string) => {
    const view = viewRef.current;
    if (!view) return;
    const run = ++searchRunRef.current;
    view.clearSearch?.();
    setSearchGroups([]);
    if (!query.trim()) {
      setSearchStatus({ state: "idle", progress: 0 });
      return;
    }
    setSearchStatus({ state: "searching", progress: 0 });
    const groups: SearchGroup[] = [];
    let count = 0;
    try {
      for await (const result of view.search({ query: query.trim() })) {
        if (run !== searchRunRef.current) return;
        if (result === "done") break;
        if (Number.isFinite(result.progress)) {
          setSearchStatus({ state: "searching", progress: result.progress });
        }
        if (result.subitems?.length && count < SEARCH_LIMIT) {
          const subitems = result.subitems.slice(0, SEARCH_LIMIT - count);
          count += subitems.length;
          groups.push({ label: result.label?.trim() ?? "", subitems });
          setSearchGroups([...groups]);
        }
      }
      if (run === searchRunRef.current)
        setSearchStatus({ state: "done", progress: 1 });
    } catch (err) {
      console.error(err);
      if (run === searchRunRef.current)
        setSearchStatus({ state: "error", progress: 0 });
    }
  };

  const clearSearch = () => {
    searchRunRef.current++;
    viewRef.current?.clearSearch?.();
    setSearchQuery("");
    setSearchGroups([]);
    setSearchStatus({ state: "idle", progress: 0 });
  };

  const goToHit = async (hit: SearchHit) => {
    if (window.innerWidth < 720) setPanel(null);
    await viewRef.current?.goTo(hit.cfi);
  };

  const loadVoices = async () => {
    const list = await voiceOptions();
    setVoices(list);
    const chosen = chosenVoice(
      list,
      viewRef.current?.language?.canonical ?? ""
    );
    setVoice(chosen);
    return chosen;
  };

  const startReading = async (from?: Range) => {
    setSpeechBar(true);
    TTSUtil.setTextRules(getTextRules(key));
    const current = voices.length ? voice : await loadVoices();
    await readAloudRef.current?.start(current, from);
  };

  const stopReading = () => {
    readAloudRef.current?.stop();
    setSpeechBar(false);
  };

  const readFrom = (sel: PageSelection | null) => {
    if (!sel) return;
    clearSelection(sel);
    startReading(sel.range);
  };

  const changeVoice = (value: string) => {
    const next = voices.find((v) => v.name === value);
    if (!next) return;
    setVoice(next);
    ConfigService.setReaderConfig("voiceName", next.name);
    readAloudRef.current?.changeVoice(next);
  };

  const changeRate = (value: number) => {
    setRate(value);
    ConfigService.setReaderConfig("voiceSpeed", String(value));
    readAloudRef.current?.changeVoice(voice);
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

  const markStyles = annotations?.canHighlight
    ? marksFor(annotations.isPdf)
    : [];
  const selectionTools: BarAction[] = [
    ...(annotations?.canHighlight
      ? [{ icon: "note" as const, label: t("Note"), onClick: () => noteSelection(selection) }]
      : []),
    { icon: "copy", label: t("Copy"), onClick: copySelection },
    { icon: "search", label: t("Search in book"), onClick: () => searchSelection(selection) },
    { icon: "headphones", label: t("Read aloud"), onClick: () => readFrom(selection) },
  ];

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
  const modes: { value: string; label: string; icon: IconName }[] =
    isFixedLayout
      ? [
          { value: "single", label: "Single page", icon: "page-single" },
          { value: "double", label: "Two pages", icon: "page-double" },
        ]
      : [
          { value: "single", label: "Single page", icon: "page-single" },
          { value: "double", label: "Two pages", icon: "page-double" },
          { value: "scroll", label: "Scroll", icon: "page-scroll" },
        ];
  const fontLabel = (font: string) =>
    font === ""
      ? t("Book's own font")
      : font === BUNDLED_READING_FONT
        ? t(BUNDLED_READING_FONT_LABEL)
        : font === "serif"
          ? t("Serif")
          : font === "sans-serif"
            ? t("Sans-serif")
            : font === "monospace"
              ? t("Monospace")
              : (fonts.find((f) => f.value === font)?.label ??
                // A device font: "Name", or a list that starts with its name.
                (/^"([^"]+)"/.exec(font)?.[1] || font));

  const fontOptions: FontOption[] = [
    ...FONT_OPTIONS.map((font) => ({ value: font, label: fontLabel(font) })),
    ...fonts,
  ];

  return (
    <div
      ref={rootRef}
      className={
        "open-reader" +
        (isChromeVisible ? " is-chrome-visible" : "") +
        (isToolDocked ? " is-tool-docked" : "") +
        (isTocDocked ? " is-toc-docked" : "") +
        (display.focus ? " is-focus" : "")
      }
      // A button clicked with the mouse would keep the focus, and show its
      // whole row for good once a key turns the page. The progress bar would
      // keep the arrow and page keys for itself.
      onClick={(e) => {
        const button = (e.target as Element).closest<HTMLElement>(
          ".open-reader-toolbar button, .open-reader-foot button, .open-reader-foot [role=slider]"
        );
        if (e.detail > 0) button?.blur();
      }}
      // A tap keeps the buttons while they show, but never brings them up.
      onTouchStart={() => {
        if (isActive) poke();
      }}
      style={
        {
          "--reader-bg": settings.backgroundColor,
          "--reader-fg": settings.textColor,
        } as React.CSSProperties
      }
    >
      <header
        className={
          "open-reader-top" +
          (isHeadBelow && display.showTitle ? " is-stacked" : "")
        }
      >
        <div className="open-reader-bar open-reader-toolbar">
          <div ref={leftToolsRef} className="open-reader-tools-group">
            <IconButton
              icon="list"
              label={t("Contents")}
              active={panel === "toc" || isTocDocked}
              disabled={status !== "ready"}
              onClick={toggleToc}
            />
            <IconButton
              icon="search"
              label={t("Search")}
              active={panel === "search"}
              disabled={status !== "ready"}
              onClick={() => setPanel(panel === "search" ? null : "search")}
            />
            <IconButton
              icon="hash"
              label={t("Go to")}
              active={panel === "goto"}
              disabled={status !== "ready" || !progress.bookPageTotal}
              onClick={openGoto}
            />
            <IconButton
              icon="headphones"
              label={t("Read aloud")}
              active={isSpeechBar}
              disabled={status !== "ready"}
              onClick={() => (isSpeechBar ? stopReading() : startReading())}
            />
            <IconButton
              icon="bookmark"
              label={
                pageBookmarks.length ? t("Remove bookmark") : t("Add bookmark")
              }
              active={pageBookmarks.length > 0}
              disabled={status !== "ready"}
              onClick={toggleBookmark}
            />
          </div>
          <span className="open-reader-spacer" />
          <div ref={rightToolsRef} className="open-reader-tools-group">
            <IconButton
              icon="focus"
              label={
                display.focus
                  ? t("Exit distraction-free mode")
                  : t("Distraction-free mode")
              }
              active={display.focus}
              onClick={() => changeDisplay("focus", !display.focus)}
            />
            <IconButton
              icon="settings"
              label={t("Reading options")}
              active={panel === "settings"}
              onClick={() => setPanel(panel === "settings" ? null : "settings")}
            />
            <IconButton
              icon="close"
              label={t("Exit")}
              onClick={leaveBook}
            />
          </div>
        </div>
        {(display.showTitle || display.showPages || display.showTimeLeft) && (
          <div
            className={
              "open-reader-head" +
              (isHeadBelow && display.showTitle ? " is-below" : "") +
              (isHeadFloating ? " is-below is-floating" : "") +
              (isHeadCrowded &&
              !isHeadBelow &&
              !isHeadFloating &&
              isChromeVisible
                ? " is-hidden"
                : "")
            }
            style={
              textBox
                ? { left: textBox.left, width: textBox.width }
                : { left: 12, right: 12 }
            }
          >
            {display.showTitle && (
              <div
                className="open-reader-head-side"
                title={
                  progress.chapter ? `${title} · ${progress.chapter}` : title
                }
              >
                <span className="open-reader-head-book">{title}</span>
                {progress.chapter && (
                  <span className="open-reader-head-chapter">
                    {progress.chapter}
                  </span>
                )}
              </div>
            )}
            <div className="open-reader-head-side is-end">
              {display.showPages && progress.page && (
                <span
                  className="open-reader-head-page"
                  title={t("Page in this chapter")}
                >
                  {progress.page}
                </span>
              )}
              {display.showTimeLeft &&
                progress.minutesLeft !== undefined &&
                progress.minutesLeft >= 1 && (
                  <span className="open-reader-head-time">
                    {t("{{count}} min left in chapter", {
                      count: Math.round(progress.minutesLeft),
                    })}
                  </span>
                )}
            </div>
          </div>
        )}
      </header>

      <main className="open-reader-stage">
        <div
          ref={hostRef}
          className="open-reader-host"
          onClick={(e) => onPageClickRef.current(e.nativeEvent)}
          onWheel={(e) => onWheelRef.current(e.nativeEvent)}
        />
        {status === "ready" && pageBookmarks.length > 0 && textBox && (
          <button
            type="button"
            className="open-reader-ribbon"
            style={{ left: textBox.left + textBox.width - 22 }}
            aria-label={t("Remove bookmark")}
            title={t("Remove bookmark")}
            onClick={toggleBookmark}
          >
            <svg viewBox="0 0 24 24" width="18" height="26" aria-hidden="true">
              <path d="M5 0h14v24l-7-6-7 6z" />
            </svg>
          </button>
        )}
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
      </main>

      <footer className="open-reader-foot">
        {status === "ready" && (
          <div
            className="open-reader-foot-inner"
            style={
              textBox
                ? { left: textBox.left, width: textBox.width }
                : { left: 12, right: 12 }
            }
          >
            {display.showNavButtons && (
              <div className="open-reader-nav open-reader-ondemand">
                {(chapters.length > 0 || !isFixedLayout) && (
                  <IconButton
                    icon="chevrons-left"
                    size="sm"
                    label={t("Previous chapter")}
                    onClick={() => goChapter(-1)}
                  />
                )}
                <IconButton
                  icon="chevron-left"
                  size="sm"
                  label={t("Previous page")}
                  onClick={() => turn("left")}
                />
              </div>
            )}
            {display.progress !== "none" ? (
              <ProgressBar
                segments={segments}
                mode={display.progress}
                labelOf={(seg) => segmentLabelsRef.current.get(seg.index) ?? ""}
                fraction={progress.fraction}
                onSeek={(fraction) => {
                  setProgress((p) => ({ ...p, fraction }));
                  viewRef.current?.goToFraction(fraction);
                }}
              />
            ) : (
              <span className="open-reader-spacer" />
            )}
            {display.showPages && progress.bookPage && (
              <button
                type="button"
                className="open-reader-book-page"
                title={
                  (isFixedLayout
                    ? t("Page in the book")
                    : t("Page in the book (estimated from the text length)")) +
                  " · " +
                  t("Go to")
                }
                onClick={openGoto}
              >
                {progress.bookPage}
              </button>
            )}
            {display.showNavButtons && (
              <div className="open-reader-nav open-reader-ondemand">
                <IconButton
                  icon="chevron-right"
                  size="sm"
                  label={t("Next page")}
                  onClick={() => turn("right")}
                />
                {(chapters.length > 0 || !isFixedLayout) && (
                  <IconButton
                    icon="chevrons-right"
                    size="sm"
                    label={t("Next chapter")}
                    onClick={() => goChapter(1)}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </footer>

      {panel === "goto" && (
        <div
          className="open-reader-goto"
          role="dialog"
          aria-label={t("Go to")}
          style={
            textBox
              ? { left: textBox.left + textBox.width / 2 }
              : { left: "50%" }
          }
        >
          <form
            className="open-reader-goto-row"
            onSubmit={(e) => {
              e.preventDefault();
              goToPage(gotoPage);
            }}
          >
            <label htmlFor="open-reader-goto-page">{t("Page")}</label>
            <input
              id="open-reader-goto-page"
              type="number"
              inputMode="numeric"
              min={1}
              max={progress.bookPageTotal}
              value={gotoPage}
              autoFocus
              onFocus={(e) => e.target.select()}
              onChange={(e) => setGotoPage(e.target.value)}
            />
            <span className="open-reader-goto-total">
              / {progress.bookPageTotal}
            </span>
            <button type="submit" disabled={!gotoPage}>
              {t("Go")}
            </button>
          </form>
          {chapters.length > 0 && (
            <label className="open-reader-goto-row">
              <span>{t("Chapter")}</span>
              <select
                value={
                  chapters.some((c) => c.href === progress.tocHref)
                    ? progress.tocHref
                    : ""
                }
                onChange={async (e) => {
                  if (!e.target.value) return;
                  setPanel(null);
                  await viewRef.current?.goTo(e.target.value);
                }}
              >
                {!chapters.some((c) => c.href === progress.tocHref) && (
                  <option value="">—</option>
                )}
                {chapters.map((c) => (
                  <option key={c.href} value={c.href}>
                    {"\u00a0\u00a0".repeat(c.depth) + c.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {(panel === "toc" || isTocDocked) && (
        <aside
          className={
            "open-reader-panel open-reader-panel--left" +
            (isTocDocked ? " open-reader-panel--docked" : "")
          }
          aria-label={t("Contents")}
        >
          <div className="open-reader-panel-head">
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
              <button
                type="button"
                role="tab"
                aria-selected={tocTab === "bookmarks"}
                onClick={() => setTocTab("bookmarks")}
              >
                {t("Bookmarks")}
                {bookmarks.length ? ` (${bookmarks.length})` : ""}
              </button>
            </div>
            {isWide && (
              <IconButton
                icon="pin"
                size="sm"
                label={
                  isTocLocked
                    ? t("Unpin the contents")
                    : t("Keep the contents open")
                }
                active={isTocLocked}
                onClick={toggleTocLock}
              />
            )}
          </div>
          {tocTab === "contents" ? (
            <nav className="open-reader-panel-body" role="tabpanel">
              {toc.length ? (
                renderToc(toc)
              ) : (
                <p className="open-reader-empty">{t("No contents")}</p>
              )}
            </nav>
          ) : tocTab === "bookmarks" ? (
            <div className="open-reader-panel-body" role="tabpanel">
              {bookmarks.length ? (
                <ul className="open-reader-toc-list">
                  {[...bookmarks]
                    .sort(
                      (a, b) =>
                        (parseFloat(a.percentage) || 0) -
                          (parseFloat(b.percentage) || 0) ||
                        Number(a.key) - Number(b.key)
                    )
                    .map((bm) => (
                      <li
                        key={bm.key}
                        className={
                          "open-reader-bookmark" +
                          (pageBookmarks.includes(bm.key) ? " is-current" : "")
                        }
                      >
                        <button
                          type="button"
                          className="open-reader-note-item"
                          onClick={() => goToBookmark(bm)}
                        >
                          <span className="open-reader-note-body">
                            <span className="open-reader-note-quote">
                              {bm.label || t("Bookmark")}
                            </span>
                            <span className="open-reader-note-chapter">
                              {[
                                bm.chapter,
                                Number.isFinite(parseFloat(bm.percentage))
                                  ? `${Math.round(parseFloat(bm.percentage) * 100)}%`
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                        </button>
                        <IconButton
                          icon="trash"
                          size="sm"
                          label={t("Delete bookmark")}
                          onClick={() => deleteBookmark(bm)}
                        />
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="open-reader-empty">
                  {t(
                    "No bookmarks yet. Use the bookmark button to mark a page."
                  )}
                </p>
              )}
            </div>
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

      {panel === "search" && (
        <aside
          className="open-reader-panel open-reader-panel--left"
          aria-label={t("Search")}
        >
          <form
            className="open-reader-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(searchQuery);
            }}
          >
            <input
              ref={searchFieldRef}
              type="search"
              aria-label={t("Search in the book")}
              placeholder={t("Search in the book")}
              value={searchQuery}
              autoFocus
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value) clearSearch();
              }}
            />
            <button type="submit" disabled={!searchQuery.trim()}>
              {t("Search")}
            </button>
          </form>
          <p className="open-reader-search-status" role="status">
            {searchStatus.state === "searching"
              ? `${t("Searching")}… ${Math.round(searchStatus.progress * 100)}%`
              : searchStatus.state === "error"
                ? t("Search failed")
                : searchStatus.state === "done"
                  ? searchGroups.length
                    ? t(
                        searchGroups.reduce(
                          (n, g) => n + g.subitems.length,
                          0
                        ) >= SEARCH_LIMIT
                          ? "First {{count}} results"
                          : "{{count}} results",
                        {
                          count: searchGroups.reduce(
                            (n, g) => n + g.subitems.length,
                            0
                          ),
                        }
                      )
                    : t("No results")
                  : ""}
          </p>
          <div className="open-reader-panel-body">
            {searchGroups.map((group, i) => (
              <section key={i} className="open-reader-search-group">
                {group.label && <h3>{group.label}</h3>}
                <ul className="open-reader-toc-list">
                  {group.subitems.map((hit) => (
                    <li key={hit.cfi}>
                      <button
                        type="button"
                        className="open-reader-search-hit"
                        onClick={() => goToHit(hit)}
                      >
                        {hit.excerpt.pre}
                        <mark>{hit.excerpt.match}</mark>
                        {hit.excerpt.post}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </aside>
      )}

      {selection && (
        <SelectionBar
          key={`${selection.x}-${selection.top}`}
          x={selection.x}
          top={selection.top}
          bottom={selection.bottom}
          styles={markStyles}
          marks={(annotations?.marksOn(selection) ?? []).map((note) =>
            highlightUtil.getHighlightValue(note.color)
          )}
          onMark={(style, color) => markSelection(selection, style, color)}
          before={
            canAskAI
              ? [
                  {
                    icon: "sparkle",
                    label: t("Ask AI"),
                    onClick: askAI,
                  },
                ]
              : []
          }
          after={selectionTools}
        />
      )}

      {isSpeechBar && (
        <div
          className="open-reader-speech"
          role="toolbar"
          aria-label={t("Read aloud")}
        >
          <IconButton
            icon="skip-back"
            label={t("Previous sentence")}
            disabled={speech === "idle"}
            onClick={() => readAloudRef.current?.skip(-1)}
          />
          {speech === "playing" || speech === "loading" ? (
            <IconButton
              icon="pause"
              label={t("Pause")}
              onClick={() => readAloudRef.current?.pause()}
            />
          ) : (
            <IconButton
              icon="play"
              label={speech === "paused" ? t("Resume") : t("Play")}
              onClick={() =>
                speech === "paused"
                  ? readAloudRef.current?.resume()
                  : startReading()
              }
            />
          )}
          <IconButton
            icon="skip-forward"
            label={t("Next sentence")}
            disabled={speech === "idle"}
            onClick={() => readAloudRef.current?.skip(1)}
          />
          <select
            aria-label={t("Voice")}
            value={voice?.name ?? ""}
            onChange={(e) => changeVoice(e.target.value)}
          >
            {!voices.length && <option value="">{t("Default voice")}</option>}
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.lang ? `${v.label} (${v.lang})` : v.label}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Speed")}
            value={String(rate)}
            onChange={(e) => changeRate(Number(e.target.value))}
          >
            {(SPEECH_RATES.includes(rate)
              ? SPEECH_RATES
              : [...SPEECH_RATES, rate].sort((a, b) => a - b)
            ).map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
          <IconButton icon="stop" label={t("Stop")} onClick={stopReading} />
        </div>
      )}

      <Toaster
        containerStyle={{ top: "calc(16px + var(--titlebar-h, 0px))" }}
        toastOptions={{
          style: {
            padding: "8px 10px",
            wordBreak: "break-word",
            whiteSpace: "normal",
          },
        }}
      />

      <AskAI
        book={status === "ready" ? bookRef.current : null}
        chapterText={screenText}
        focusBook={focusBook}
        onAddModel={addModel}
      />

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
          <MarkPicker
            styles={markStyles}
            value={highlightUtil.getHighlightValue(editor.color)}
            onChange={(color) => setEditor({ ...editor, color })}
          />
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
            <OptionSection title={t("Theme")}>
              <div className="open-reader-theme-list">
                {readingThemes.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={
                      !settings.customTheme &&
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
              <CustomThemePanel
                themes={customThemes}
                current={settings.customTheme}
                onSelect={applyCustomTheme}
                onChange={changeCustomTheme}
                onCreate={createCustomTheme}
                onDelete={deleteCustomTheme}
              />
            </OptionSection>

            {!isFixedLayout && (
              <OptionSection title={t("Text")}>
                <FontPicker
                  value={settings.fontFamily}
                  label={fontLabel(settings.fontFamily)}
                  fonts={fontOptions}
                  onChange={(font) => changeSetting("fontFamily", font)}
                />
                <div className="open-reader-option-pair">
                  <div>
                    <span className="open-reader-option-label">
                      {t("Font size")}
                    </span>
                    <ScrubField
                      icon="font-size"
                      label={t("Font size")}
                      unit="px"
                      value={settings.fontSize}
                      min={13}
                      max={80}
                      step={1}
                      lessLabel={t("Smaller text")}
                      moreLabel={t("Larger text")}
                      onChange={(value) => changeSetting("fontSize", value)}
                    />
                  </div>
                  <div>
                    <span className="open-reader-option-label">
                      {t("Line height")}
                    </span>
                    <ScrubField
                      icon="line-height"
                      label={t("Line height")}
                      value={settings.lineHeight}
                      min={1}
                      max={3}
                      step={0.05}
                      lessLabel={t("Less line height")}
                      moreLabel={t("More line height")}
                      onChange={(value) => changeSetting("lineHeight", value)}
                    />
                  </div>
                </div>
                <OptionRow label={t("Alignment")}>
                  <Segmented
                    isIconOnly
                    label={t("Text align")}
                    value={settings.textAlign}
                    onChange={(value) => changeSetting("textAlign", value)}
                    options={[
                      {
                        value: "",
                        label: t("As in the book"),
                        icon: "open-book",
                      },
                      { value: "left", label: t("Left"), icon: "align-left" },
                      {
                        value: "center",
                        label: t("Center"),
                        icon: "align-center",
                      },
                      {
                        value: "right",
                        label: t("Right"),
                        icon: "align-right",
                      },
                      {
                        value: "justify",
                        label: t("Justify"),
                        icon: "align-justify",
                      },
                    ]}
                  />
                </OptionRow>
                <SliderRow
                  label={t("Letter spacing")}
                  value={settings.letterSpacing}
                  min={0}
                  max={20}
                  step={0.5}
                  onChange={(value) => changeSetting("letterSpacing", value)}
                />
                <SliderRow
                  label={t("Paragraph spacing")}
                  value={settings.paraSpacing}
                  min={0}
                  max={120}
                  step={2}
                  onChange={(value) => changeSetting("paraSpacing", value)}
                />
              </OptionSection>
            )}

            <OptionSection title={t("Layout")}>
              <Segmented
                label={t("Page layout")}
                value={settings[modeKey]}
                onChange={(value) => changeSetting(modeKey, value)}
                options={modes.map((mode) => ({
                  ...mode,
                  label: t(mode.label),
                }))}
              />
              {!isFixedLayout && (
                <SliderRow
                  label={t("Margin")}
                  value={settings.margin}
                  min={-40}
                  max={80}
                  step={4}
                  onChange={(value) => changeSetting("margin", value)}
                />
              )}
            </OptionSection>

            {canAnimateTurns() && settings[modeKey] !== "scroll" && (
              <OptionSection title={t("Page turn")}>
                <div
                  className="open-reader-turns"
                  role="group"
                  aria-label={t("Page turn")}
                >
                  {PAGE_TURNS.map((style) => (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={display.pageTurn === style}
                      onClick={() => changeDisplay("pageTurn", style)}
                    >
                      {t(TURN_LABELS[style])}
                    </button>
                  ))}
                </div>
              </OptionSection>
            )}

            <OptionSection title={t("On the page")}>
              <div className="open-reader-checks">
                {(
                  [
                    ["showTitle", "Book and chapter title"],
                    ["showPages", "Page numbers"],
                    ["showTimeLeft", "Time left in chapter"],
                    ["showNavButtons", "Page and chapter buttons"],
                    ["focus", "Distraction-free mode"],
                    ["keepAwake", "Keep the screen on"],
                  ] as const
                ).map(([name, label]) => (
                  <SwitchRow
                    key={name}
                    variant="panel"
                    title={t(label)}
                    isEnabled={display[name]}
                    onClick={() => changeDisplay(name, !display[name])}
                  />
                ))}
              </div>
            </OptionSection>

            <OptionSection title={t("Progress bar")}>
              <Segmented
                label={t("Progress bar")}
                value={display.progress}
                onChange={(value) => changeDisplay("progress", value)}
                options={[
                  { value: "both", label: t("Both") },
                  { value: "book", label: t("Book") },
                  { value: "chapter", label: t("Chapter") },
                  { value: "none", label: t("Off") },
                ]}
              />
            </OptionSection>

            <OptionSection title={t("Buttons")}>
              <Segmented
                label={t("Buttons")}
                value={display.buttons}
                onChange={(value) => changeDisplay("buttons", value)}
                options={[
                  { value: "always", label: t("Always show") },
                  { value: "auto", label: t("Show on mouse move or drag") },
                ]}
              />
            </OptionSection>
          </div>
        </aside>
      )}
    </div>
  );
};

export default OpenReader;
