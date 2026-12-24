import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Icon from "../../components/ui/icon";
import IconButton from "../../components/ui/iconButton";
import { ReadingTimeUtil } from "../../utils/core";
import Popover from "./popover";
import {
  formatDay,
  formatRange,
  PRESETS,
  type Choice,
  type DayRange,
} from "./ranges";

const { dateToKey, parseDateKey } = ReadingTimeUtil;

const sorted = (a: string, b: string): DayRange =>
  a <= b ? { start: a, end: b } : { start: b, end: a };

interface CalendarProps {
  range: DayRange;
  /** The first and the last day that can be chosen. */
  limits: DayRange;
  month: Date;
  onMonthChange: (month: Date) => void;
  onChoose: (range: DayRange) => void;
}

const Calendar = ({
  range,
  limits,
  month,
  onMonthChange,
  onChoose,
}: CalendarProps) => {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [first, setFirst] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const shown = first ? sorted(first, pointed ?? first) : range;

  const year = month.getFullYear();
  const index = month.getMonth();
  const days = useMemo(
    () =>
      Array.from({ length: new Date(year, index + 1, 0).getDate() }, (_, i) =>
        dateToKey(new Date(year, index, i + 1))
      ),
    [year, index]
  );
  const press = (day: string) => {
    if (first) return onChoose(sorted(first, day));
    setFirst(day);
    setPointed(null);
  };
  const lookOf = (day: string) =>
    (day === shown.start ? " is-start" : "") +
    (day === shown.end ? " is-end" : "") +
    (day > shown.start && day < shown.end ? " is-in-range" : "");

  return (
    <>
      <p className="stats-range-popover-title">
        {t("Select the first day, then the last day")}
      </p>
      <div className="stats-calendar-head">
        <IconButton
          icon="chevron-left"
          size="sm"
          label={t("Previous month")}
          disabled={days[0] <= limits.start}
          onClick={() => onMonthChange(new Date(year, index - 1, 1))}
        />
        <span className="stats-calendar-month" aria-live="polite">
          {ReadingTimeUtil.formatMonthYearLabel(month, language)}
        </span>
        <IconButton
          icon="chevron-right"
          size="sm"
          label={t("Next month")}
          disabled={days[days.length - 1] >= limits.end}
          onClick={() => onMonthChange(new Date(year, index + 1, 1))}
        />
      </div>
      <div className="stats-calendar-grid">
        {ReadingTimeUtil.getWeekdayLabels(language).map((name, i) => (
          <span key={i} className="stats-calendar-weekday">
            {name}
          </span>
        ))}
        {days.map((day, i) => (
          <button
            key={day}
            type="button"
            className={"stats-calendar-day" + lookOf(day)}
            style={i ? undefined : { gridColumnStart: month.getDay() + 1 }}
            aria-label={formatDay(day, language)}
            aria-pressed={day >= shown.start && day <= shown.end}
            disabled={day < limits.start || day > limits.end}
            onClick={() => press(day)}
            onPointerEnter={() => setPointed(day)}
            onFocus={() => setPointed(day)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p className="stats-calendar-footer">
        <Icon name="clock" size={14} />
        {formatRange(shown, language)}
      </p>
    </>
  );
};

interface Props {
  choice: Choice;
  range: DayRange;
  firstDay?: string;
  onChoose: (choice: Choice) => void;
}

/** The ready-made ranges and the calendar for an own one. */
const RangePicker = ({ choice, range, firstDay, onChoose }: Props) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => new Date());
  const isOwn = typeof choice === "object";

  const open = (next: boolean) => {
    if (next) {
      const last = parseDateKey(range.end);
      setMonth(new Date(last.getFullYear(), last.getMonth(), 1));
    }
    setIsOpen(next);
  };

  return (
    <div className="stats-ranges">
      {PRESETS.map(({ preset, label }) => (
        <button
          key={preset}
          type="button"
          className="stats-range-pill"
          aria-pressed={choice === preset}
          onClick={() => onChoose(preset)}
        >
          {t(label)}
        </button>
      ))}
      <Popover
        className="stats-range-picker"
        popoverClassName="stats-range-popover"
        label={t("Custom")}
        isOpen={isOpen}
        onOpenChange={open}
        layoutKey={dateToKey(month)}
        button={(props) => (
          <button
            type="button"
            className={"stats-range-pill" + (isOwn ? " is-active" : "")}
            {...props}
          >
            <Icon name="calendar" size={14} />
            {t("Custom")}
          </button>
        )}
      >
        <Calendar
          range={range}
          limits={{
            start: firstDay ?? range.start,
            end: dateToKey(new Date()),
          }}
          month={month}
          onMonthChange={setMonth}
          onChoose={(own) => {
            setIsOpen(false);
            onChoose(own);
          }}
        />
      </Popover>
    </div>
  );
};

export default RangePicker;
