import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import Icon, { type IconName } from "../../components/ui/icon";
import { useAppStore } from "../../store/useAppStore";
import { ReadingTimeUtil } from "../../utils/core";
import Activity from "./activity";
import BestBooks from "./bestBooks";
import BookPicker from "./bookPicker";
import RangePicker from "./rangePicker";
import { formatRange, PRESETS, type Choice } from "./ranges";
import TimeChart, { type ChartKind } from "./timeChart";
import { useStats } from "./useStats";
import "./stats.css";

type Stats = NonNullable<ReturnType<typeof useStats>>;

const { formatDuration } = ReadingTimeUtil;
const BEST_BOOKS = 9;
const CHARTS: [ChartKind, string, IconName][] = [
  ["bar", "Bar Chart", "bars"],
  ["line", "Line Chart", "trend"],
];

const Cards = ({ stats }: { stats: Stats }) => {
  const { t } = useTranslation();
  const cards: [IconName, string | number, string][] = [
    ["book-stack", stats.booksRead, "Books read"],
    ["squares", formatDuration(stats.total), "Total reading time"],
    ["clock", stats.streak, "Reading streak (days)"],
    ["line-chart", formatDuration(stats.average), "Daily average"],
  ];
  return (
    <div className="stats-cards">
      {cards.map(([icon, value, label]) => (
        <div key={label} className="stats-card">
          <div className={`stats-card-icon is-${icon}`}>
            <Icon name={icon} size={icon === "clock" ? 30 : 28} />
          </div>
          <div className="stats-card-value">{value}</div>
          <div className="stats-card-label">{t(label)}</div>
        </div>
      ))}
    </div>
  );
};

const ChartPanel = ({ stats }: { stats: Stats }) => {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [choice, setChoice] = useState<Choice>("30d");
  const [kind, setKind] = useState<ChartKind>("bar");
  const [bookKey, setBookKey] = useState("");
  const { times, readBooks } = stats;

  const range = useMemo(
    () => (typeof choice === "string" ? times.getDateRange(choice) : choice),
    [choice, times]
  );
  const points = useMemo(
    () =>
      ReadingTimeUtil.bucketStats(
        times.getRangeStats(range.start, range.end, bookKey || undefined),
        { dailyLimit: 92, weeklyLimit: Infinity, lang: language }
      ),
    [times, range, bookKey, language]
  );
  const books = useMemo(
    () =>
      readBooks
        .map(({ book }) => book)
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true })
        ),
    [readBooks]
  );
  const title =
    typeof choice === "string"
      ? t(PRESETS.find(({ preset }) => preset === choice)!.title)
      : formatRange(choice, language);

  return (
    <div className="stats-chart-wrapper stats-panel">
      <div className="stats-chart-head">
        <div className="stats-chart-range">
          <div className="stats-section-title">{title}</div>
          <RangePicker
            choice={choice}
            range={range}
            firstDay={stats.firstDay}
            onChoose={setChoice}
          />
        </div>
        <div className="stats-chart-tools">
          <div className="stats-chart-tabs">
            {CHARTS.map(([name, label, icon]) => (
              <button
                key={name}
                type="button"
                className="stats-chart-tab"
                aria-label={t(label)}
                title={t(label)}
                aria-pressed={kind === name}
                onClick={() => setKind(name)}
              >
                <Icon name={icon} size={16} />
              </button>
            ))}
          </div>
          <BookPicker books={books} chosen={bookKey} onChoose={setBookKey} />
        </div>
      </div>
      <TimeChart points={points} kind={kind} />
    </div>
  );
};

const StatsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleMode = useAppStore((s) => s.handleMode);
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const stats = useStats();

  useEffect(() => {
    handleMode("stats");
  }, [handleMode]);

  // What was found is shown in the library's list.
  useEffect(() => {
    if (!isSearch) return;
    handleMode("home");
    navigate("/manager/home");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearch]);

  const best = useMemo(
    () =>
      [...(stats?.readBooks ?? [])]
        .sort((a, b) => b.seconds - a.seconds)
        .slice(0, BEST_BOOKS),
    [stats]
  );

  return (
    <div className="stats-page">
      <h1 className="stats-title">{t("Reading Stats")}</h1>
      {stats && (
        <>
          <Cards stats={stats} />
          <ChartPanel stats={stats} />
          {best.length > 0 && <BestBooks books={best} />}
          <Activity daily={stats.daily} />
        </>
      )}
    </div>
  );
};

export default StatsPage;
