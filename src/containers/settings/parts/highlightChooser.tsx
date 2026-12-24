import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { AppConfig } from "../../../utils/core";
import type { HighlightValue } from "../../../utils/core/highlightUtil";
import "./highlightChooser.css";

const COLORS: Record<string, string[]> = AppConfig.HighlightPresetColors;
const COLOR_NAMES: Record<string, string> = {
  "#F3C9C9": "Pink",
  "#FEF3CD": "Yellow",
  "#CEFACD": "Green",
  "#CDE9FA": "Blue",
  "#FF0000": "Red",
  "#60A5FA": "Blue",
  "#FF9900": "Orange",
  "#2EFF2E": "Green",
};

interface Props {
  value: HighlightValue;
  onChange: (value: HighlightValue) => void;
  /** How text looks in a style and colour. */
  preview: (styleType: string, color: string) => CSSProperties;
  label: string;
}

/** A style for marked text, and one of its colours. */
const HighlightChooser = ({ value, onChange, preview, label }: Props) => {
  const { t } = useTranslation();
  return (
    <div className="tts-highlight" role="group" aria-label={label}>
      <div className="tts-highlight-style-tabs">
        {AppConfig.HighlightStyleTypes.map((style) => {
          const isChosen = style.value === value.styleType;
          const color = isChosen ? value.color : COLORS[style.value][0];
          return (
            <button
              key={style.value}
              type="button"
              className="tts-highlight-style-tab"
              aria-pressed={isChosen}
              onClick={() =>
                onChange({
                  styleType: style.value,
                  color: COLORS[style.value][0],
                })
              }
            >
              <span
                className="tts-highlight-sample"
                style={preview(style.value, color)}
                aria-hidden="true"
              >
                Aa
              </span>
              <span>{t(style.label)}</span>
            </button>
          );
        })}
      </div>
      <div className="tts-highlight-color-container">
        {(COLORS[value.styleType] ?? []).map((color) => (
          <button
            key={color}
            type="button"
            className="tts-highlight-color-item"
            style={{ backgroundColor: color }}
            aria-label={t(COLOR_NAMES[color] ?? color)}
            aria-pressed={color === value.color}
            onClick={() => onChange({ ...value, color })}
          />
        ))}
      </div>
    </div>
  );
};

export default HighlightChooser;
