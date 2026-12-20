/**
 * Reading positions shared by the two readers.
 *
 * Both readers use the book's `recordLocation` record, which the library and
 * sync already use. The old reader's fields (`chapterDocIndex`, `text`,
 * `count`, ...) say where a reader was; the new reader writes them too, so
 * the old reader opens at the same place. The new reader also keeps its exact
 * spot (an EPUB CFI) under `open`, with a signature of the old-format fields
 * it wrote. When those fields change (the old reader moved, a note was opened
 * from the notes list, another device synced), the signature no longer
 * matches and the new reader converts the old fields instead.
 */

export interface OpenPosition {
  cfi: string;
  fraction: number;
  updatedAt: number;
  /** legacySignature() of the record when this was written. */
  sig?: string;
}

export interface RelocateDetail {
  cfi?: string;
  fraction?: number;
  tocItem?: { label?: string; href?: string } | null;
  section?: { current: number; total: number };
}

/** The old reader's fields for a position. */
export interface LegacyFields {
  chapterDocIndex: number;
  text: string;
  count: number | "";
}

export type StartLocation =
  | { kind: "cfi"; cfi: string }
  | { kind: "legacy"; index: number; text: string; count: string; page: string }
  | { kind: "fraction"; fraction: number }
  | { kind: "start" };

/** What identifies an old-format position, to notice when it changes. */
export const legacySignature = (record: any) =>
  [
    record?.chapterDocIndex ?? "",
    record?.count ?? "",
    String(record?.text ?? "").slice(0, 64),
    record?.page ?? "",
  ].join("|");

const hasLegacyPosition = (record: any) =>
  record?.chapterDocIndex !== undefined &&
  record?.chapterDocIndex !== null &&
  record?.chapterDocIndex !== "";

/** Where to open a book, from its stored record. */
export const startLocation = (record: any): StartLocation => {
  const open = record?.open;
  if (open?.cfi && typeof open.cfi === "string") {
    if (typeof open.sig === "string") {
      if (open.sig === legacySignature(record))
        return { kind: "cfi", cfi: open.cfi };
    } else {
      // Written by the first preview, before signatures: trust it unless the
      // old reader's percentage has moved away from it.
      const shared = parseFloat(record.percentage);
      const own = Number(open.fraction);
      const moved =
        Number.isFinite(shared) &&
        Number.isFinite(own) &&
        Math.abs(shared - own) > 0.02;
      if (!moved) return { kind: "cfi", cfi: open.cfi };
    }
  }
  if (hasLegacyPosition(record)) {
    const index = parseInt(record.chapterDocIndex, 10);
    return {
      kind: "legacy",
      index: Number.isFinite(index) && index > 0 ? index : 0,
      text: String(record.text ?? ""),
      count: String(record.count ?? ""),
      page: String(record.page ?? ""),
    };
  }
  // Very old EPUB records kept a full CFI.
  if (typeof record?.cfi === "string" && /^epubcfi\(.*!.*\)$/.test(record.cfi))
    return { kind: "cfi", cfi: record.cfi };
  const fraction = parseFloat(record?.percentage);
  if (Number.isFinite(fraction) && fraction > 0 && fraction < 1)
    return { kind: "fraction", fraction };
  return { kind: "start" };
};

/** The record to store after the reader moved. */
export const nextRecord = (
  record: any,
  detail: RelocateDetail,
  legacy: LegacyFields | null,
  now = Date.now()
) => {
  const next = { ...(record && typeof record === "object" ? record : {}) };
  if (typeof detail.fraction === "number" && Number.isFinite(detail.fraction)) {
    next.percentage = String(Math.min(1, Math.max(0, detail.fraction)));
  }
  if (detail.tocItem?.label) next.chapterTitle = detail.tocItem.label.trim();
  if (detail.tocItem?.href) next.chapterHref = detail.tocItem.href;
  if (legacy) {
    next.chapterDocIndex = String(legacy.chapterDocIndex);
    next.text = legacy.text;
    next.count = String(legacy.count);
    next.page = "";
    next.timestamp = Math.floor(now / 1000);
    // Older fields the old reader would prefer over `text`, now out of date.
    delete next.cfi;
    delete next.xpath;
  }
  if (detail.cfi) {
    next.open = {
      cfi: detail.cfi,
      fraction: typeof detail.fraction === "number" ? detail.fraction : 0,
      updatedAt: now,
      sig: legacySignature(next),
    } satisfies OpenPosition;
  }
  return next;
};

/**
 * The note position the new reader stores in a note's `cfi` field: the old
 * reader's fields, so it can open the note, and the highlight's CFI.
 */
export const notePosition = (
  fields: LegacyFields & {
    chapterTitle: string;
    chapterHref: string;
    percentage: number;
  },
  cfi: string
) => {
  const position: any = {
    text: fields.text,
    count: String(fields.count),
    chapterTitle: fields.chapterTitle,
    chapterDocIndex: String(fields.chapterDocIndex),
    chapterHref: fields.chapterHref,
    percentage: String(fields.percentage),
    page: "",
  };
  position.open = {
    cfi,
    fraction: fields.percentage,
    updatedAt: Date.now(),
    sig: legacySignature(position),
  };
  return position;
};

/** The highlight CFI the new reader stored in a note, if any. */
export const noteCFI = (note: { cfi: string }): string | null => {
  try {
    const cfi = JSON.parse(note.cfi)?.open?.cfi;
    return typeof cfi === "string" ? cfi : null;
  } catch {
    return null;
  }
};
