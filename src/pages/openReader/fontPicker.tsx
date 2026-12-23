/**
 * Font choice with a search box: the app's and the user's fonts first, and
 * the device's own fonts in a separate list.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cssFamily } from "../../engine/reader/settings";
import { BUNDLED_READING_FONT } from "../../utils/reader/readingDefaults";
import {
  allowSystemFonts,
  loadFontInto,
  systemFontAccess,
  systemFonts,
  type FontAccess,
  type FontOption,
} from "./fonts";

/** The app's own copy of Lora has another name than the books' one. */
const previewStyle = (font: string) =>
  font
    ? {
        fontFamily:
          font === BUNDLED_READING_FONT ? "'Lora Variable'" : cssFamily(font),
      }
    : undefined;

interface Props {
  value: string;
  label: string;
  /** Built-in fonts and those added in Settings. */
  fonts: FontOption[];
  onChange: (value: string) => void;
}

const FontPicker: React.FC<Props> = ({ value, label, fonts, onChange }) => {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [access, setAccess] = useState<FontAccess | "loading">("loading");
  const [device, setDevice] = useState<FontOption[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    // Added fonts show in their own look.
    fonts.forEach((font) => {
      loadFontInto(document, font.value).catch(() => {});
    });
    let isStale = false;
    (async () => {
      const state = await systemFontAccess();
      const list = state === "granted" ? await systemFonts() : [];
      if (isStale) return;
      setDevice(list);
      setAccess(state);
    })();
    return () => {
      isStale = true;
    };
    // The list of added fonts doesn't change while a book is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [access]);

  const askForFonts = async () => {
    const list = await allowSystemFonts();
    setDevice(list);
    setAccess(list.length ? "granted" : await systemFontAccess());
  };

  const matching = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    const match = (f: FontOption) =>
      words.every((w) => f.label.toLowerCase().includes(w));
    return { fonts: fonts.filter(match), device: device.filter(match) };
  }, [query, fonts, device]);

  const item = (font: FontOption) => (
    <li key={font.value}>
      <button
        type="button"
        aria-pressed={font.value === value}
        style={previewStyle(font.value)}
        onClick={() => onChange(font.value)}
      >
        {font.label}
      </button>
    </li>
  );
  const none = <p className="open-reader-hint">{t("No fonts found")}</p>;

  return (
    <div className="open-reader-fonts">
      <button
        type="button"
        className="open-reader-fonts-current"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
      >
        <span style={previewStyle(value)}>{label}</span>
        <span aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
      </button>
      {isOpen && (
        <div className="open-reader-fonts-body">
          <p className="open-reader-hint">
            {t("Add your own fonts in Settings → Font management.")}
          </p>
          <input
            type="search"
            value={query}
            placeholder={t("Search fonts")}
            aria-label={t("Search fonts")}
            onChange={(e) => setQuery(e.target.value)}
          />
          <h3>{t("Fonts")}</h3>
          {matching.fonts.length ? <ul>{matching.fonts.map(item)}</ul> : none}
          <h3>{t("On this device")}</h3>
          {access === "granted" && (
            <div ref={listRef} className="open-reader-fonts-device">
              {matching.device.length ? (
                <ul>{matching.device.map(item)}</ul>
              ) : (
                none
              )}
            </div>
          )}
          {access === "ask" && (
            <button
              type="button"
              className="open-reader-fonts-ask"
              onClick={askForFonts}
            >
              {t("Show this device's fonts")}
            </button>
          )}
          {access === "denied" && (
            <p className="open-reader-hint">
              {t(
                "Access to this device's fonts is blocked. Allow it in the browser's site settings."
              )}
            </p>
          )}
          {access === "none" && (
            <p className="open-reader-hint">
              {t("Apps can't list the fonts on this device.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default FontPicker;
