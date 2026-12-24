import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";
import { ConfigService } from "../../../utils/core";
import { parseColorInput } from "../../../utils/format";
import { reloadManager } from "../../../utils/storage/libraryData";
import { Row, SmallButton } from "../parts";
import { THEME_COLORS } from "./themeColors";

const FIRST_OWN_COLOR = "#0179CA";

const choose = (color: string) => {
  ConfigService.setReaderConfig("themeColor", color);
  reloadManager();
};

/** Any colour, with a picker or typed in. */
const OwnColor = ({ start }: { start: string }) => {
  const { t } = useTranslation();
  const [color, setColor] = useState(start);
  const [text, setText] = useState(start);

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const pick = (next: string) => {
    setColor(next);
    setText(next);
  };
  const readText = () => {
    const typed = parseColorInput(text);
    if (typed) pick(typed);
    return typed;
  };

  return (
    <div ref={ref} className="theme-own-color">
      <HexColorPicker color={color} onChange={pick} />
      <div className="theme-own-color__field">
        <input
          type="text"
          className="color-input-box"
          aria-label={t("Color code")}
          placeholder="#rrggbb / rgba(r,g,b,a)"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={readText}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing)
              readText();
          }}
        />
        <SmallButton isMain onClick={() => choose(readText() ?? color)}>
          {t("Confirm")}
        </SmallButton>
      </div>
    </div>
  );
};

const ThemeColor = () => {
  const { t } = useTranslation();
  const [isPicking, setIsPicking] = useState(false);
  const stored: string =
    ConfigService.getReaderConfig("themeColor") || "default";
  const isOwn = !THEME_COLORS.some(({ value }) => value === stored);
  const ownColor = isOwn ? stored : FIRST_OWN_COLOR;
  const looks = (isChosen: boolean) =>
    "theme-setting-item" + (isChosen ? " active-theme-item" : "");

  return (
    <>
      <Row title={t("Theme color")} />
      <div className="setting-below-row">
        <div className="setting-pills" role="group" aria-label={t("Theme color")}>
          {THEME_COLORS.map(({ value, dot, name }) => (
            <button
              key={value}
              type="button"
              className={looks(value === stored)}
              aria-pressed={value === stored}
              style={value === "default" ? undefined : { color: dot }}
              onClick={() => choose(value)}
            >
              <span className="theme-dot" style={{ background: dot }} />
              {t(name)}
            </button>
          ))}
          <button
            type="button"
            className={looks(isOwn)}
            aria-pressed={isOwn}
            aria-expanded={isPicking}
            style={{ color: ownColor }}
            onClick={() => setIsPicking(!isPicking)}
          >
            <span className="theme-dot is-own" style={{ color: ownColor }} />
            {t("Custom")}
          </button>
        </div>
        {isPicking && <OwnColor start={ownColor} />}
      </div>
    </>
  );
};

export default ThemeColor;
