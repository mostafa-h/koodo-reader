import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ReadingTimeUtil } from "../../utils/core";

const { dateToKey, formatDuration, parseDateKey } = ReadingTimeUtil;

const WEEKS = 52;
/** From how many seconds a day gets the next colour. */
const STEPS = [1, 300, 900, 1800];
const levelOf = (seconds: number) =>
  STEPS.filter((step) => seconds >= step).length;

/** Columns of days, Sunday first, up to today. */
const getWeeks = (today = new Date()): string[][] => {
  const sunday = today.getDate() - today.getDay() - (WEEKS - 1) * 7;
  const last = dateToKey(today);
  return Array.from({ length: WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, day) =>
      dateToKey(
        new Date(
          today.getFullYear(),
          today.getMonth(),
          sunday + week * 7 + day
        )
      )
    ).filter((day) => day <= last)
  );
};

/** The month named above each column, or "". */
const getMonths = (weeks: string[][], language: string): string[] => {
  const nameOf = (day: string) =>
    ReadingTimeUtil.formatMonthLabel(parseDateKey(day).getMonth(), language);
  const names = weeks.map((days) => {
    const first = days.find((day) => day.endsWith("-01"));
    return first ? nameOf(first) : "";
  });
  // The first month stands above the first column, if there is room.
  if (!names[0] && !names[1] && !names[2]) names[0] = nameOf(weeks[0][0]);
  return names;
};

/** A year of days, darker with more reading. */
const Activity = ({ daily }: { daily: Record<string, number> }) => {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const weeks = useMemo(() => getWeeks(), []);
  const months = useMemo(() => getMonths(weeks, language), [weeks, language]);
  const weekdays = ReadingTimeUtil.getWeekdayLabels(language, "short");
  return (
    <div className="stats-heatmap-wrapper stats-panel">
      <div className="stats-section-title">{t("Reading Activity")}</div>
      <div className="heatmap-scroll">
        <div className="heatmap">
          <div className="heatmap-weekdays">
            {weekdays.map((name, day) => (
              <span key={day} className="heatmap-weekday-label">
                {day % 2 ? name : ""}
              </span>
            ))}
          </div>
          <div className="heatmap-weeks">
            {weeks.map((days, week) => (
              <div key={days[0]} className="heatmap-week">
                <span className="heatmap-month-label">{months[week]}</span>
                <div className="heatmap-col">
                  {days.map((day) => (
                    <div
                      key={day}
                      className={`heatmap-cell is-level-${levelOf(daily[day] || 0)}`}
                      title={`${day}: ${formatDuration(daily[day] || 0)}`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="heatmap-legend" aria-hidden>
        {[0, ...STEPS].map((step) => (
          <span
            key={step}
            className={`heatmap-legend-cell is-level-${levelOf(step)}`}
          />
        ))}
      </div>
    </div>
  );
};

export default Activity;
