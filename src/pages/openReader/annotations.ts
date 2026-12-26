/**
 * Highlights and notes in the open reader. They are the same records the old
 * reader uses (the `notes` table), so both readers show and edit the same
 * highlights. See engine/reader/legacy.ts for how old records are read.
 */
import type Note from "../../models/Note";
import { createNote } from "../../models/Note";
import DatabaseService from "../../utils/storage/databaseService";
import { ConfigService, HighlightUtil } from "../../utils/core";
import { syncNote } from "../../utils/sync/noteSync";
import { Overlayer } from "../../engine/foliate/overlayer.js";
import { pageViewport } from "../../engine/pdfBook";
import {
  legacyHighlightRange,
  legacyPositionAt,
  noteText,
  toCharRange,
  type CharRange,
} from "../../engine/reader/legacy";
import { noteCFI, notePosition } from "../../engine/reader/position";
import {
  parsePdfRange,
  selectionCoords,
  viewportBoxes,
} from "../../engine/reader/pdfNotes";

import {
  isTextStyle,
  markFamily,
  TextMarks,
  type MarkStyle,
} from "./textMarks";

export const highlightUtil = new HighlightUtil(ConfigService);

/** A text selection in one of the book's pages. */
export interface PageSelection {
  doc: Document;
  index: number;
  range: Range;
}

export interface ChapterInfo {
  label: string;
  href: string;
  fraction: number;
}

const LINES: Record<string, any> = {
  underline: Overlayer.underline,
  strikethrough: Overlayer.strikethrough,
  wavy: Overlayer.squiggly,
};

const flatToc = (items: any[] | undefined, out: any[] = []) => {
  for (const item of items ?? []) {
    out.push(item);
    flatToc(item.subitems, out);
  }
  return out;
};

/** CSS for a PDF highlight box in the given style. */
const pdfBoxStyle = (styleType: string, color: string) => {
  if (styleType === "underline" || styleType === "wavy")
    return `border-bottom:2px ${styleType === "wavy" ? "dashed" : "solid"} ${color}`;
  if (styleType === "strikethrough")
    return `background:linear-gradient(transparent 45%, ${color} 45%, ${color} 55%, transparent 55%)`;
  return `background:${color};mix-blend-mode:multiply`;
};

export class Annotations {
  notes: Note[] = [];
  /**
   * Reflowable books: annotation value (a CFI) → its notes, and back. The
   * same words can be bold and underlined, each with a note of its own.
   */
  private byValue = new Map<string, Note[]>();
  private textMarks = new TextMarks();
  private valueOf = new Map<string, string>();
  /** PDF pages drawn so far, to redraw their highlights. */
  private pdfDocs = new Map<number, Document>();

  constructor(
    private view: any,
    private bookKey: string,
    readonly isPdf: boolean,
    private onChange: () => void
  ) {}

  async load() {
    this.notes =
      ((await DatabaseService.getRecordsByBookKey(
        this.bookKey,
        "notes"
      )) as Note[]) || [];
    this.onChange();
  }

  /** Whether highlights can be made in this book (not in comics). */
  get canHighlight() {
    return this.isPdf || !this.view?.isFixedLayout;
  }

  /** The section (chapter or PDF page) a note belongs to. */
  sectionOf(note: Note): number | null {
    if (this.isPdf) {
      const range = parsePdfRange(note.range);
      if (range) return range.page;
    }
    const cfi = noteCFI(note);
    if (cfi) {
      const index = this.view?.resolveNavigation?.(cfi)?.index;
      if (Number.isFinite(index)) return index;
    }
    let position: any = {};
    try {
      position = JSON.parse(note.cfi) || {};
    } catch {
      // Plain text: treat as unknown.
    }
    // PDF notes from 1.7.4 and older.
    if (position.fingerprint && Number.isFinite(Number(position.page)))
      return Number(position.page) - 1;
    // EPUB notes from 1.5.2 and older: found by chapter title.
    if (position.cfi && note.chapter) {
      const item = flatToc(this.view?.book?.toc).find(
        (i) => i.label?.trim() === note.chapter.trim()
      );
      const index = item ? this.view.resolveNavigation(item.href)?.index : null;
      if (Number.isFinite(index)) return index;
    }
    const index = Number(note.chapterIndex);
    return Number.isFinite(index) ? index : null;
  }

  private docOf(index: number): Document | null {
    if (this.isPdf) return this.pdfDocs.get(index) ?? null;
    return (
      this.view?.renderer?.getContents?.().find((c: any) => c.index === index)
        ?.doc ?? null
    );
  }

  /** Draws the highlights of a section that just loaded (reflowable books). */
  async showSection(index: number) {
    if (this.isPdf) return;
    const doc = this.docOf(index);
    if (!doc) return;
    for (const note of this.notes) {
      if (this.sectionOf(note) === index) await this.drawText(note, index, doc);
    }
  }

  private async drawText(note: Note, index: number, doc: Document) {
    let cfi = noteCFI(note);
    if (!cfi) {
      const range = legacyHighlightRange(doc, note);
      if (!range) return;
      cfi = this.view.getCFI(index, range) as string;
    }
    if (this.valueOf.get(note.key) !== cfi) await this.undraw(note);
    const others = (this.byValue.get(cfi) ?? []).filter(
      (n) => n.key !== note.key
    );
    this.byValue.set(cfi, [...others, note]);
    this.valueOf.set(note.key, cfi);
    await this.view.addAnnotation({ value: cfi });
  }

  /** Takes a note off the page and leaves the others on the same words. */
  private async undraw(note: Note) {
    const value = this.valueOf.get(note.key);
    if (!value) return;
    this.valueOf.delete(note.key);
    const others = (this.byValue.get(value) ?? []).filter(
      (n) => n.key !== note.key
    );
    if (others.length) {
      this.byValue.set(value, others);
      await this.view.addAnnotation({ value });
    } else {
      this.byValue.delete(value);
      this.textMarks.remove(value);
      await this.view.deleteAnnotation({ value });
    }
  }

  /** foliate's draw-annotation event: draws the marks on the same words. */
  onDraw = (event: CustomEvent) => {
    const { draw, annotation, doc, range } = event.detail;
    const notes = this.byValue.get(annotation.value);
    if (!notes) return;
    // Older notes can hold two highlights on the same words: show the last.
    const byFamily = new Map(
      notes
        .map((n) => highlightUtil.getHighlightValue(n.color))
        .map((mark) => [markFamily(mark.styleType), mark])
    );
    const marks = [...byFamily.values()];
    this.textMarks.set(annotation.value, doc, range, marks);
    // Lines go over the highlight. Bold and colored text draw nothing here,
    // but the empty group makes them clickable.
    const drawn = marks
      .filter((mark) => !isTextStyle(mark.styleType))
      .sort(
        (a, b) => Number(!!LINES[a.styleType]) - Number(!!LINES[b.styleType])
      );
    draw((rects: DOMRectList) => {
      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      for (const { styleType, color } of drawn)
        group.append(
          (LINES[styleType] ?? Overlayer.highlight)(rects, { color })
        );
      return group;
    });
  };

  /** The note behind a highlight foliate reported as clicked. */
  noteForValue(value: string) {
    const notes = this.byValue.get(value) ?? [];
    return [...notes].reverse().find((n) => n.notes) ?? notes.at(-1) ?? null;
  }

  private pdfRange({ doc, index, range }: PageSelection) {
    const viewport = pageViewport(doc);
    const img = doc.querySelector("#canvas img");
    if (!viewport || !img) return null;
    const coords = selectionCoords(
      Array.from(range.getClientRects()),
      img.getBoundingClientRect(),
      viewport
    );
    return coords.length
      ? JSON.stringify({ page: index, coords, readerMode: "single" })
      : null;
  }

  /** The marks on exactly the selected words. */
  marksOn(selection: PageSelection): Note[] {
    if (this.isPdf) {
      const stored = this.pdfRange(selection);
      return this.notes.filter((note) => note.range === stored);
    }
    const cfi = this.view.getCFI(selection.index, selection.range);
    return this.byValue.get(cfi) ?? [];
  }

  /**
   * Adds a mark to the selected words. The same mark again takes it off, and
   * another color replaces the old one. A mark with a written note stays.
   */
  async toggle(
    selection: PageSelection,
    style: MarkStyle,
    color: string,
    chapter: ChapterInfo
  ) {
    const value = `${style}-${color}`;
    const current = this.marksOn(selection).find(
      (note) =>
        markFamily(highlightUtil.getHighlightValue(note.color).styleType) ===
        markFamily(style)
    );
    if (!current) await this.create(selection, value, "", chapter);
    else if (current.color !== value)
      await this.update(current, { color: value });
    else if (!current.notes) await this.remove(current);
  }

  /** Draws the highlights of a PDF page after it was drawn. */
  drawPdfPage = (index: number, doc: Document) => {
    this.pdfDocs.set(index, doc);
    const layer = doc.querySelector(".noteLayer");
    const viewport = pageViewport(doc);
    if (!layer || !viewport) return;
    layer.replaceChildren();
    for (const note of this.notes) {
      const range = parsePdfRange(note.range);
      if (!range || range.page !== index) continue;
      const { styleType, color } = highlightUtil.getHighlightValue(note.color);
      for (const box of viewportBoxes(viewport, range.coords)) {
        const div = doc.createElement("div");
        div.dataset.key = note.key;
        div.style.cssText =
          `position:absolute;left:${box.left}px;top:${box.top}px;` +
          `width:${box.width}px;height:${box.height}px;` +
          pdfBoxStyle(styleType, color);
        layer.append(div);
      }
    }
  };

  /** Whether a click in a page landed on a highlight foliate will open. */
  isOnHighlight(doc: Document, x: number, y: number) {
    const content = this.view?.renderer
      ?.getContents?.()
      .find((c: any) => c.doc === doc);
    const [value] = content?.overlayer?.hitTest?.({ x, y }) ?? [];
    return !!(value && this.byValue.has(value));
  }

  /** The PDF note under a click, if any. */
  pdfNoteAt(doc: Document, x: number, y: number): Note | null {
    for (const div of Array.from(
      doc.querySelectorAll<HTMLElement>(".noteLayer > div")
    )) {
      const r = div.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
        return this.notes.find((n) => n.key === div.dataset.key) ?? null;
    }
    return null;
  }

  /** Saves a highlight (with an optional note) for a selection. */
  async create(
    selection: PageSelection,
    color: string,
    notes: string,
    chapter: ChapterInfo
  ): Promise<Note | null> {
    const { doc, index, range } = selection;
    const text = noteText(range.toString());
    if (!text.trim()) return null;
    const total = this.view?.book?.sections?.length || 1;
    let position: any;
    let stored: string;
    if (this.isPdf) {
      const pdfRange = this.pdfRange(selection);
      if (!pdfRange) return null;
      stored = pdfRange;
      position = notePosition(
        {
          chapterDocIndex: index,
          text: "",
          count: "",
          chapterTitle: chapter.label,
          chapterHref: chapter.href,
          percentage: total > 1 ? index / (total - 1) : 1,
        },
        this.view.getCFI(index)
      );
    } else {
      const cfi = this.view.getCFI(index, range) as string;
      const at = legacyPositionAt(doc.body, range.startContainer);
      position = notePosition(
        {
          chapterDocIndex: index,
          text: at?.text ?? "",
          count: at?.count ?? "",
          chapterTitle: chapter.label,
          chapterHref: chapter.href,
          percentage: chapter.fraction,
        },
        cfi
      );
      let charRange: CharRange;
      try {
        charRange = toCharRange(doc, range);
      } catch (error) {
        console.warn(
          "Could not measure the highlight for the old reader",
          error
        );
        charRange = { characterRange: { start: 0, end: 0 }, backward: false };
      }
      stored = JSON.stringify(charRange);
    }
    const note = createNote({
      bookKey: this.bookKey,
      chapter: chapter.label,
      chapterIndex: index,
      text,
      cfi: JSON.stringify(position),
      range: stored,
      notes,
      percentage: position.percentage,
      color,
    });
    await DatabaseService.saveRecord(note, "notes");
    // Goes on by itself: a service that is slow or away doesn't hold up reading.
    void syncNote(note, this.bookKey, {
      getBook: (key) => DatabaseService.getRecord(key, "books"),
    });
    this.notes = [...this.notes, note];
    await this.redraw(note);
    this.onChange();
    return note;
  }

  async update(note: Note, changes: { notes?: string; color?: string }) {
    const next = Object.assign(note, changes);
    await DatabaseService.updateRecord(next, "notes");
    this.notes = this.notes.map((n) => (n.key === note.key ? next : n));
    await this.redraw(next);
    this.onChange();
  }

  async remove(note: Note) {
    await DatabaseService.deleteRecord(note.key, "notes");
    this.notes = this.notes.filter((n) => n.key !== note.key);
    await this.undraw(note);
    const index = this.sectionOf(note);
    if (this.isPdf && index !== null) {
      const doc = this.pdfDocs.get(index);
      if (doc) this.drawPdfPage(index, doc);
    }
    this.onChange();
  }

  private async redraw(note: Note) {
    const index = this.sectionOf(note);
    if (index === null) return;
    const doc = this.docOf(index);
    if (!doc) return;
    if (this.isPdf) this.drawPdfPage(index, doc);
    else await this.drawText(note, index, doc);
  }

  /** Opens the page of a note and returns where it was found. */
  async goTo(note: Note) {
    const index = this.sectionOf(note);
    const known = noteCFI(note) ?? this.valueOf.get(note.key);
    if (known && !this.isPdf) return this.view.goTo(known);
    if (index === null) return;
    await this.view.goTo(index);
    if (this.isPdf) return;
    await this.showSection(index);
    const found = this.valueOf.get(note.key);
    if (found) await this.view.goTo(found);
  }
}
