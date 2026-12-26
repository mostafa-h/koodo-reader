const START = "<think>";
const END = "</think>";

/** How much of the end of `text` could be the beginning of `tag`. */
const startOfTag = (text: string, tag: string): number => {
  for (let size = Math.min(tag.length - 1, text.length); size > 0; size--)
    if (tag.startsWith(text.slice(-size))) return size;
  return 0;
};

/**
 * Leaves out what a model thinks aloud: the first <think>…</think> of an
 * answer that comes in pieces, and the blank space after it.
 */
export const skipThinking = () => {
  let state: "before" | "inside" | "behind" | "over" = "before";
  let kept = "";

  return {
    /** What can be shown of the answer so far, after this piece. */
    push: (piece: string): string => {
      if (state === "over") return piece;
      kept += piece;
      let shown = "";
      if (state === "before") {
        const at = kept.indexOf(START);
        if (at < 0) {
          const end = kept.length - startOfTag(kept, START);
          shown = kept.slice(0, end);
          kept = kept.slice(end);
          return shown;
        }
        shown = kept.slice(0, at);
        kept = kept.slice(at + START.length);
        state = "inside";
      }
      if (state === "inside") {
        const at = kept.indexOf(END);
        if (at < 0) {
          kept = kept.slice(kept.length - startOfTag(kept, END));
          return shown;
        }
        kept = kept.slice(at + END.length);
        state = "behind";
      }
      kept = kept.trimStart();
      if (kept) {
        state = "over";
        shown += kept;
        kept = "";
      }
      return shown;
    },
    /** What was held back because a tag could have followed. */
    end: (): string => (state === "before" ? kept : ""),
  };
};
