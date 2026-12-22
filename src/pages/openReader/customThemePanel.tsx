/** Colour choices for the reader's custom theme. */
import React, { useEffect, useRef, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";
import { contrast, type CustomTheme } from "../../engine/reader/customTheme";

const PARTS: [keyof CustomTheme, string][] = [
  ["background", "Background"],
  ["text", "Text"],
  ["heading", "Headings"],
  ["link", "Links"],
];

interface Props {
  theme: CustomTheme;
  onChange: (theme: CustomTheme) => void;
}

const CustomThemePanel: React.FC<Props> = ({ theme, onChange }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(theme);
  const [part, setPart] = useState<keyof CustomTheme>("background");
  // The picker answers a typed colour with its own, slightly rounded one;
  // only what is picked in it by hand counts.
  const isPickingRef = useRef(false);
  const pendingRef = useRef<CustomTheme | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Restyling the book on every move of the picker would make it lag.
  const flush = () => {
    clearTimeout(timerRef.current);
    if (pendingRef.current) onChangeRef.current(pendingRef.current);
    pendingRef.current = null;
  };
  useEffect(() => flush, []);
  const change = (color: string) => {
    const next = { ...draft, [part]: color };
    setDraft(next);
    pendingRef.current = next;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, 120);
  };

  const shown = draft[part] || draft.text;
  const isOptional = part === "heading" || part === "link";
  const weakest = Math.min(
    ...[draft.text, draft.heading, draft.link]
      .filter(Boolean)
      .map((color) => contrast(color, draft.background))
  );
  return (
    <div className="open-reader-custom-theme">
      <div className="open-reader-color-parts">
        {PARTS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={part === key}
            onClick={() => {
              isPickingRef.current = false;
              setPart(key);
            }}
          >
            <span
              className="open-reader-color-dot"
              style={{ background: draft[key] || draft.text }}
            />
            {t(label)}
          </button>
        ))}
      </div>
      <div
        onPointerDownCapture={() => (isPickingRef.current = true)}
        onTouchStartCapture={() => (isPickingRef.current = true)}
        onKeyDownCapture={() => (isPickingRef.current = true)}
      >
        <HexColorPicker
          color={shown}
          onChange={(color) => {
            if (isPickingRef.current) change(color);
          }}
        />
      </div>
      <div className="open-reader-color-row">
        <HexColorInput
          prefixed
          color={shown}
          onChange={(color) => {
            isPickingRef.current = false;
            change(color);
          }}
          aria-label={t("Color code")}
          spellCheck={false}
        />
        {isOptional && draft[part] && (
          <button
            type="button"
            onClick={() => {
              isPickingRef.current = false;
              change("");
            }}
          >
            {t("Same as text")}
          </button>
        )}
      </div>
      {weakest < 4.5 && (
        <small className="open-reader-hint" role="status">
          {t(
            "These colors are close to each other, so text may be hard to read."
          )}
        </small>
      )}
    </div>
  );
};

export default CustomThemePanel;
