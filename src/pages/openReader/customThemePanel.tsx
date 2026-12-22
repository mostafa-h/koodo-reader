/** The reader's saved custom themes, and the editor for the one in use. */
import React, { useEffect, useRef, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";
import { contrast, type CustomTheme } from "../../engine/reader/customTheme";

const MAX_THEMES = 50;

type Part = "background" | "text" | "heading" | "link";
const PARTS: [Part, string][] = [
  ["background", "Background"],
  ["text", "Text"],
  ["heading", "Headings"],
  ["link", "Links"],
];

interface EditorProps {
  theme: CustomTheme;
  onChange: (theme: CustomTheme) => void;
}

const ThemeEditor: React.FC<EditorProps> = ({ theme, onChange }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(theme);
  const [part, setPart] = useState<Part>("background");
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
  const change = (value: string, key: Part | "name" = part) => {
    const next = { ...draft, [key]: value };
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
      <input
        className="open-reader-theme-name"
        value={draft.name}
        maxLength={40}
        placeholder={t("Theme name")}
        aria-label={t("Theme name")}
        onChange={(e) => change(e.target.value, "name")}
      />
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

interface Props {
  themes: CustomTheme[];
  current: CustomTheme | null;
  onSelect: (theme: CustomTheme) => void;
  onChange: (theme: CustomTheme) => void;
  onCreate: () => void;
  onDelete: (theme: CustomTheme) => void;
}

const CustomThemePanel: React.FC<Props> = ({
  themes,
  current,
  onSelect,
  onChange,
  onCreate,
  onDelete,
}) => {
  const { t } = useTranslation();
  const [isEditing, setEditing] = useState(false);
  return (
    <div
      className="open-reader-themes"
      role="group"
      aria-label={t("My themes")}
    >
      <div className="open-reader-theme-list">
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            title={theme.name}
            aria-pressed={theme.id === current?.id}
            style={{ background: theme.background, color: theme.text }}
            onClick={() => {
              if (theme.id === current?.id) return;
              setEditing(false);
              onSelect(theme);
            }}
          >
            {theme.name || t("Custom")}
          </button>
        ))}
        {themes.length < MAX_THEMES && (
          <button
            type="button"
            className="is-new"
            onClick={() => {
              setEditing(true);
              onCreate();
            }}
          >
            + {t("New theme")}
          </button>
        )}
      </div>
      {current && (
        <div className="open-reader-color-row">
          <button
            type="button"
            aria-expanded={isEditing}
            onClick={() => setEditing(!isEditing)}
          >
            {isEditing ? t("Done") : t("Edit theme")}
          </button>
          <button type="button" onClick={() => onDelete(current)}>
            {t("Delete theme")}
          </button>
        </div>
      )}
      {current && isEditing && (
        <ThemeEditor key={current.id} theme={current} onChange={onChange} />
      )}
    </div>
  );
};

export default CustomThemePanel;
