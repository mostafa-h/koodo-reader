import { useMemo } from "react";
import { marked } from "marked";
import { normalizeNoteType } from "../../models/Note";
import { sanitizeUnsafeHtml } from "../../utils/ui/sanitize";
import "./noteContent.css";

interface Props {
  content: string;
  type?: string | null;
  className?: string;
}

/** The text of a note: as typed, from Markdown, or from cleaned HTML. */
const NoteContent = ({ content, type, className }: Props) => {
  const kind = normalizeNoteType(type);
  const html = useMemo(() => {
    if (kind === "text") return "";
    const source =
      kind === "markdown"
        ? (marked.parse(content || "", { async: false, breaks: true }) as string)
        : content || "";
    return sanitizeUnsafeHtml(source);
  }, [content, kind]);
  const classes = `note-content is-${kind}${className ? " " + className : ""}`;
  return kind === "text" ? (
    <div className={classes}>{content}</div>
  ) : (
    <div className={classes} dangerouslySetInnerHTML={{ __html: html }} />
  );
};

export default NoteContent;
