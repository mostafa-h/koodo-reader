import { ReadingTimeUtil } from "../../utils/core";

export type Preset = (typeof PRESETS)[number]["preset"];
export interface DayRange {
  start: string;
  end: string;
}
/** One of the ready-made ranges, or an own one. */
export type Choice = Preset | DayRange;

export const PRESETS = [
  { preset: "7d", label: "7 Days", title: "Last 7 Days" },
  { preset: "30d", label: "30 Days", title: "Last 30 Days" },
  { preset: "3m", label: "3 Months", title: "Last 3 Months" },
  { preset: "6m", label: "6 Months", title: "Last 6 Months" },
  { preset: "1y", label: "1 Year", title: "Last Year" },
] as const;

export const formatDay = (day: string, language: string): string =>
  new Intl.DateTimeFormat(ReadingTimeUtil.getDateLocale(language), {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(ReadingTimeUtil.parseDateKey(day));

export const formatRange = ({ start, end }: DayRange, language: string) =>
  `${formatDay(start, language)} – ${formatDay(end, language)}`;
