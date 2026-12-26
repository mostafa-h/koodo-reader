/** Where a note is, as the reader keeps places ("recordLocation"). */
import { getShownDateLocale } from "../../../utils/dateLocale";
export const getNotePlace = (note: {
  cfi: string;
  chapter: string;
}): Record<string, any> => {
  let place: any = null;
  try {
    place = JSON.parse(note.cfi);
  } catch {
    // A bare place in an EPUB.
  }
  if (!place || typeof place !== "object")
    return { cfi: note.cfi, chapterTitle: note.chapter };
  // PDF places of old versions, with pages from 1.
  if (place.fingerprint && place.page) {
    const index = String(Number(place.page) - 1);
    return { ...place, chapterDocIndex: index, chapterHref: "title" + index };
  }
  return place;
};

/** A note's key is the time it was made; "" if it isn't one. */
export const getNoteDate = (key: string): string => {
  const date = new Date(Number(key));
  return key && !isNaN(date.getTime()) ? date.toLocaleString(getShownDateLocale()) : "";
};
