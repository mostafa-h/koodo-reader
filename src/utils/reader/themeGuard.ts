import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import { getOuterDoc } from "./docUtil";

/**
 * Works around a race in the reader library: when two renders overlap
 * (for example a theme picked right after pinning the panel), the slower
 * one can finish last and put the previous text colour back. After a
 * colour change we wait for rendering to settle, compare the book's real
 * text colour with the saved one and render again if they differ.
 */
const FIRST_CHECK_MS = 800;
const RECHECK_MS = 1500;
const MAX_RERENDERS = 2;

let pending: ReturnType<typeof setTimeout> | null = null;

const toRgb = (color: string | null | undefined) => {
  const parts = (color || "").match(/[\d.]+/g);
  return parts && parts.length >= 3 ? parts.slice(0, 3).map(Number).join(",") : "";
};

/** True when the rendered text colour differs from the saved one. */
export const isTextColorStale = () => {
  const wanted = toRgb(ConfigService.getReaderConfig("textColor"));
  if (!wanted) return false; // no custom colour: the book's own applies
  const doc = getOuterDoc();
  const sample = doc?.querySelector("p") || doc?.body;
  if (!doc || !sample) return false;
  const shown = toRgb(doc.defaultView?.getComputedStyle(sample).color);
  return !!shown && shown !== wanted;
};

export const ensureReaderTextColor = (render: () => unknown) => {
  if (pending) clearTimeout(pending);
  let rerenders = 0;
  const check = () => {
    pending = null;
    if (!isTextColorStale() || rerenders >= MAX_RERENDERS) return;
    rerenders += 1;
    render();
    pending = setTimeout(check, RECHECK_MS);
  };
  pending = setTimeout(check, FIRST_CHECK_MS);
};
