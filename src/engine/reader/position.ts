/**
 * Reading positions for the open reader.
 *
 * Both readers share the book's `recordLocation` record, which the library
 * and sync already use. The open reader keeps its exact spot (an EPUB CFI)
 * under `open`, and updates the shared `percentage` and `chapterTitle`.
 * The old reader's own fields are left alone, so switching back still works.
 * Until positions are converted (stage 4, step 4), each reader starts from
 * its own spot, or from the shared percentage when it has none.
 */

export interface OpenPosition {
  cfi: string;
  fraction: number;
  updatedAt: number;
}

export interface RelocateDetail {
  cfi?: string;
  fraction?: number;
  tocItem?: { label?: string } | null;
  section?: { current: number; total: number };
}

export type StartLocation =
  | { kind: "cfi"; cfi: string }
  | { kind: "fraction"; fraction: number }
  | { kind: "section"; index: number }
  | { kind: "start" };

/** Where to open a book, from its stored record. */
export const startLocation = (record: any): StartLocation => {
  if (record?.open?.cfi && typeof record.open.cfi === "string") {
    // The old reader may have moved on since; prefer its newer percentage.
    const shared = parseFloat(record.percentage);
    const ownFraction = Number(record.open.fraction);
    const movedElsewhere =
      Number.isFinite(shared) &&
      Number.isFinite(ownFraction) &&
      Math.abs(shared - ownFraction) > 0.02;
    if (!movedElsewhere) return { kind: "cfi", cfi: record.open.cfi };
  }
  const fraction = parseFloat(record?.percentage);
  if (Number.isFinite(fraction) && fraction > 0 && fraction < 1) {
    return { kind: "fraction", fraction };
  }
  const index = parseInt(record?.chapterDocIndex, 10);
  if (Number.isFinite(index) && index > 0) return { kind: "section", index };
  return { kind: "start" };
};

/** The record to store after the reader moved. */
export const nextRecord = (
  record: any,
  detail: RelocateDetail,
  now = Date.now()
) => {
  const next = { ...(record && typeof record === "object" ? record : {}) };
  if (typeof detail.fraction === "number" && Number.isFinite(detail.fraction)) {
    next.percentage = String(Math.min(1, Math.max(0, detail.fraction)));
  }
  if (detail.tocItem?.label) next.chapterTitle = detail.tocItem.label.trim();
  if (detail.cfi) {
    next.open = {
      cfi: detail.cfi,
      fraction: typeof detail.fraction === "number" ? detail.fraction : 0,
      updatedAt: now,
    } satisfies OpenPosition;
  }
  return next;
};
