import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import IconButton from "../iconButton";
import "./miniCalendar.css";
import { getShownDateLocale } from "../../../utils/dateLocale";

export interface MiniCalendarProps {
  /** Seconds read per day, keyed by local date "YYYY-MM-DD". */
  readingTime?: Record<string, number>;
  /** "month" grid, or a compact "week" strip for phones. */
  variant?: "month" | "week";
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn?: 0 | 1;
  /** Starting date (defaults to today). */
  initialDate?: Date;
  onSelectDay?: (date: Date) => void;
}

export const toDayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// 0 = none, 1..4 = more reading. Thresholds in minutes: 1, 15, 30, 60.
const level = (seconds = 0) =>
  seconds <= 0 ? 0 : seconds < 900 ? 1 : seconds < 1800 ? 2 : seconds < 3600 ? 3 : 4;

const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

const MiniCalendar: React.FC<MiniCalendarProps> = ({
  readingTime = {},
  variant = "month",
  weekStartsOn = 1,
  initialDate,
  onSelectDay,
}) => {
  const { t } = useTranslation();
  const today = new Date();
  const todayKey = toDayKey(today);
  const [anchor, setAnchor] = useState(() => initialDate ?? today);

  const days = useMemo(() => {
    if (variant === "week") {
      const offset = (anchor.getDay() - weekStartsOn + 7) % 7;
      const start = addDays(anchor, -offset);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const offset = (first.getDay() - weekStartsOn + 7) % 7;
    const start = addDays(first, -offset);
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    const total = Math.ceil((offset + last.getDate()) / 7) * 7;
    return Array.from({ length: total }, (_, i) => addDays(start, i));
  }, [anchor, variant, weekStartsOn]);

  const locale = getShownDateLocale();
  const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: "long" });
  const titleFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dayLabelFmt = new Intl.DateTimeFormat(locale, { dateStyle: "full" });

  const move = (dir: -1 | 1) => {
    if (variant === "week") setAnchor(addDays(anchor, dir * 7));
    else setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1));
  };

  const minutesLabel = (s?: number) =>
    s ? t("{{count}} min read", { count: Math.max(1, Math.round(s / 60)) }) : t("No reading");

  return (
    <div className={`ui-calendar ui-calendar--${variant}`}>
      <div className="ui-calendar__header">
        <span className="ui-calendar__title" aria-live="polite">
          {titleFmt.format(variant === "week" ? days[3] : anchor)}
        </span>
        <div className="ui-calendar__nav">
          <IconButton
            icon="chevron-left"
            size="sm"
            label={variant === "week" ? t("Previous week") : t("Previous month")}
            onClick={() => move(-1)}
          />
          <IconButton
            icon="chevron-right"
            size="sm"
            label={variant === "week" ? t("Next week") : t("Next month")}
            onClick={() => move(1)}
          />
        </div>
      </div>
      <div className="ui-calendar__grid" role="grid" aria-label={t("Reading calendar")}>
        <div className="ui-calendar__row" role="row">
          {days.slice(0, 7).map((d) => (
            <span
              key={"h" + d.getDay()}
              className="ui-calendar__weekday"
              role="columnheader"
              aria-label={weekdayLong.format(d)}
            >
              {weekdayFmt.format(d)}
            </span>
          ))}
        </div>
        {Array.from({ length: days.length / 7 }, (_, w) => (
          <div className="ui-calendar__row" role="row" key={w}>
            {days.slice(w * 7, w * 7 + 7).map((d) => {
              const key = toDayKey(d);
              const secs = readingTime[key];
              const outside = variant === "month" && d.getMonth() !== anchor.getMonth();
              return (
                <span role="gridcell" key={key} className="ui-calendar__cell">
                  <button
                    type="button"
                    className={
                      "ui-calendar__day" +
                      ` is-level-${level(secs)}` +
                      (key === todayKey ? " is-today" : "") +
                      (outside ? " is-outside" : "")
                    }
                    aria-label={`${dayLabelFmt.format(d)}: ${minutesLabel(secs)}`}
                    aria-current={key === todayKey ? "date" : undefined}
                    onClick={() => onSelectDay?.(d)}
                    tabIndex={onSelectDay ? 0 : -1}
                  >
                    {d.getDate()}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MiniCalendar;
