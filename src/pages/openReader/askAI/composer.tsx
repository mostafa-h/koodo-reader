import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/ui";
import { sampleQuestions } from "../../../constants/sampleQuestions";
import type { Tab } from "./talks";

interface Props {
  tab: Tab;
  /** What the field starts with. */
  first: string;
  /** The width it is shown in: lines break elsewhere when it changes. */
  width: number;
  /** False when it wasn't sent. */
  onSend: (text: string) => boolean;
}

/** The ready-made questions, and the field for one's own. */
const Composer = ({ tab, first, width, onSend }: Props) => {
  const { t } = useTranslation();
  const [text, setText] = useState(first);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }, []);

  // As high as its text; the style sheet says from where to where.
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight + 2}px`;
    field.scrollTop = field.scrollHeight;
  }, [text, width]);

  const send = () => {
    if (onSend(text)) setText("");
    fieldRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="ask-ai__foot">
      <div className="ask-ai__samples">
        {sampleQuestions
          .filter(({ mode }) => mode === tab)
          .map(({ emoji, question }) => (
            <button
              key={question}
              type="button"
              onClick={() => onSend(t(question))}
            >
              {emoji} {t(question)}
            </button>
          ))}
      </div>
      <div className="ask-ai__write">
        <textarea
          ref={fieldRef}
          id="assist-input"
          rows={1}
          aria-label={t("Ask AI")}
          placeholder={t(
            tab === "ask"
              ? "Ask anything about this chapter"
              : "Ask anything about reading or learning"
          )}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey))
              return;
            if (event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
        />
        <Button onClick={send}>{t("Send")}</Button>
      </div>
    </div>
  );
};

export default Composer;
