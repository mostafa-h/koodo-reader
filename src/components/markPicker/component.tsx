import React from "react";
import { useTranslation } from "react-i18next";
import { MARKS, type MarkStyle } from "../../pages/openReader/textMarks";
import Icon from "../ui/icon";
import "./markPicker.css";

interface SwatchesProps {
  style: MarkStyle;
  current: string | null;
  onPick: (color: string) => void;
}

/** The colors one kind of mark can have. */
export const MarkSwatches: React.FC<SwatchesProps> = ({
  style,
  current,
  onPick,
}) => {
  const { t } = useTranslation();
  const { label, colors } = MARKS[style];
  return (
    <>
      {colors.map(([color, name]) => (
        <button
          key={color}
          type="button"
          className={"open-reader-swatch open-reader-swatch--" + style}
          style={{ "--swatch": color } as React.CSSProperties}
          data-tip={t(name)}
          aria-label={`${t(label)}: ${t(name)}`}
          aria-pressed={current === color}
          onClick={() => onPick(color)}
        />
      ))}
    </>
  );
};

interface PickerProps {
  styles: MarkStyle[];
  /** "style-#color", as notes store it. */
  value: { styleType: string; color: string };
  onChange: (value: string) => void;
}

/** Picks how a note marks its text. */
const MarkPicker: React.FC<PickerProps> = ({ styles, value, onChange }) => {
  const { t } = useTranslation();
  const style = value.styleType as MarkStyle;
  return (
    <div className="open-reader-mark-picker">
      <div className="open-reader-segmented" role="group" aria-label={t("Style")}>
        {styles.map((name) => (
          <button
            key={name}
            type="button"
            data-tip={t(MARKS[name].label)}
            aria-label={t(MARKS[name].label)}
            aria-pressed={name === style}
            onClick={() =>
              name !== style && onChange(`${name}-${MARKS[name].colors[0][0]}`)
            }
          >
            <Icon name={MARKS[name].icon} size={18} />
          </button>
        ))}
      </div>
      {MARKS[style]?.colors.length > 1 && (
        <div className="open-reader-swatches">
          <MarkSwatches
            style={style}
            current={value.color}
            onPick={(color) => onChange(`${style}-${color}`)}
          />
        </div>
      )}
    </div>
  );
};

export default MarkPicker;
