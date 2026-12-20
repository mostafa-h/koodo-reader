/**
 * Helpers for reading aloud with foliate-js's tts.js, which gives each block
 * of a page as SSML with a <mark> before each sentence.
 */

/** One sentence to speak; `mark` names it for TTS.setMark (highlighting). */
export interface SpeechSegment {
  mark: string | null;
  text: string;
}

const SSML_NS = "http://www.w3.org/2001/10/synthesis";

/** Collapses white space, as speech engines read it anyway. */
export const speechText = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Splits a block's SSML at its marks. Text before the first mark has no
 * mark. Segments with nothing to say are dropped.
 */
export const ssmlSegments = (ssml: string | undefined | null) => {
  if (!ssml) return [] as SpeechSegment[];
  const doc = new DOMParser().parseFromString(ssml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return [];
  const segments: SpeechSegment[] = [];
  let current: SpeechSegment = { mark: null, text: "" };
  const walk = (node: Node) => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 3 || child.nodeType === 4) {
        current.text += child.nodeValue ?? "";
      } else if (child.nodeType === 1) {
        const el = child as Element;
        const name = el.localName;
        if (
          name === "mark" &&
          (!el.namespaceURI || el.namespaceURI === SSML_NS)
        ) {
          segments.push(current);
          current = { mark: el.getAttribute("name"), text: "" };
        } else if (name === "break") {
          current.text += " ";
        } else {
          walk(el);
        }
      }
    }
  };
  walk(doc.documentElement);
  segments.push(current);
  return segments
    .map((s) => ({ mark: s.mark, text: speechText(s.text) }))
    .filter((s) => /[\p{L}\p{N}]/u.test(s.text));
};

/** Speeds offered, as speech rates (1 is normal). */
export const SPEECH_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

/** The stored speed ("voiceSpeed"), or 1. */
export const speechRate = (stored: string | null | undefined) => {
  const rate = parseFloat(stored ?? "");
  return Number.isFinite(rate) && rate > 0 ? Math.min(rate, 4) : 1;
};
