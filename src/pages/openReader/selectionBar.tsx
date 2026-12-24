import React, { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "../../components/ui";
import { ConfigService } from "../../utils/core";
import { MarkSwatches } from "../../components/markPicker";
import { MARKS, markFamily, type MarkStyle } from "./textMarks";

const EDGE = 8;
const LAST_COLORS_KEY = "openReaderMarkColors";

const lastColors = (): Partial<Record<MarkStyle, string>> => {
  try {
    return JSON.parse(ConfigService.getReaderConfig(LAST_COLORS_KEY)) || {};
  } catch {
    return {};
  }
};

export interface BarAction {
  icon: IconName;
  label: string;
  onClick: () => void;
}

interface Props {
  /** Where the selected text is in the window. */
  x: number;
  top: number;
  bottom: number;
  /** The marks this book can show; none in comics. */
  styles: MarkStyle[];
  /** The marks already on the selected words. */
  marks: { styleType: string; color: string }[];
  onMark: (style: MarkStyle, color: string) => void;
  /** Groups of tools, with a line between them. */
  before: BarAction[];
  after: BarAction[];
}

/** The bar over selected text: marks in the middle, tools on both sides. */
const SelectionBar: React.FC<Props> = ({
  x,
  top,
  bottom,
  styles,
  marks,
  onMark,
  before,
  after,
}) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<React.CSSProperties>({
    visibility: "hidden",
  });
  const [open, setOpen] = useState<MarkStyle | null>(null);
  const [colors, setColors] = useState(lastColors);

  // Over the text when there is room, else under it, and inside the window.
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const { offsetWidth: width, offsetHeight: height } = bar;
    const above = top - height - EDGE;
    const under = Math.min(bottom + EDGE, window.innerHeight - height - EDGE);
    setPlace({
      left: Math.max(
        EDGE,
        Math.min(x - width / 2, window.innerWidth - width - EDGE)
      ),
      top: above >= 56 ? above : under,
    });
  }, [x, top, bottom, open, styles.length, before.length, after.length]);

  const markOf = (style: MarkStyle) =>
    marks.find((mark) => mark.styleType === style);
  const colorOf = (style: MarkStyle) =>
    markOf(style)?.color ?? colors[style] ?? MARKS[style].colors[0][0];

  const pick = (style: MarkStyle, color: string) => {
    const next = { ...colors, [style]: color };
    setColors(next);
    ConfigService.setReaderConfig(LAST_COLORS_KEY, JSON.stringify(next));
    onMark(style, color);
  };

  // The first press marks the text in the last color and shows the others.
  const press = (style: MarkStyle) => {
    const hasColors = MARKS[style].colors.length > 1;
    const isOn = !!markOf(style);
    setOpen(hasColors && !(isOn && open === style) ? style : null);
    if (!isOn || !hasColors || open === style) onMark(style, colorOf(style));
  };

  const renderActions = (actions: BarAction[]) =>
    actions.length > 0 && (
      <div className="open-reader-selection-group">
        {actions.map(({ icon, label, onClick }) => (
          <button
            key={label}
            type="button"
            data-tip={label}
            aria-label={label}
            onClick={onClick}
          >
            <Icon name={icon} size={18} />
          </button>
        ))}
      </div>
    );

  return (
    <div
      ref={ref}
      className="open-reader-selection-menu"
      role="toolbar"
      aria-label={t("Selected text")}
      style={place}
      // Keeps the text selected while the bar is in use.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="open-reader-selection-row">
        {renderActions(before)}
        {styles.length > 0 && (
          <div className="open-reader-selection-group">
            {styles.map((style) => {
              const hasColors = MARKS[style].colors.length > 1;
              return (
                <button
                  key={style}
                  type="button"
                  data-tip={t(MARKS[style].label)}
                  aria-label={t(MARKS[style].label)}
                  aria-pressed={!!markOf(style)}
                  aria-expanded={hasColors ? open === style : undefined}
                  onClick={() => press(style)}
                >
                  <Icon name={MARKS[style].icon} size={18} />
                  {hasColors && (
                    <span
                      className="open-reader-selection-color"
                      style={{ background: colorOf(style) }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
        {renderActions(after)}
      </div>
      {open && (
        <div
          className="open-reader-selection-colors"
          role="group"
          aria-label={t("{{name}} color", { name: t(MARKS[open].label) })}
        >
          <MarkSwatches
            style={open}
            current={
              marks.find((m) => markFamily(m.styleType) === markFamily(open))
                ?.styleType === open
                ? colorOf(open)
                : null
            }
            onPick={(color) => pick(open, color)}
          />
        </div>
      )}
    </div>
  );
};

export default SelectionBar;
