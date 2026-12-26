import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ConfigService, ReadingTimeUtil } from "../../utils/core";
import {
  BookCover,
  Button,
  Icon,
  ProgressRing,
  SectionHeader,
  StatTile,
} from "../../components/ui";
import { SideContent } from "../../components/sideColumn";
import BookModel from "../../models/Book";
import { useAppStore } from "../../store/useAppStore";
import { vexPromptAsync } from "../../utils/ui/dialogs";
import { formatDuration, useBookDetails } from "../home/useHomeData";
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_YEARLY_GOAL,
  HeatmapCell,
  readDailyGoal,
  readYearlyGoal,
  useJournalData,
  useRecentNotes,
} from "./useJournalData";
import "./journal.css";

/** Heatmap shade 0-4, measured against the daily goal. */
const level = (seconds: number, goalMinutes: number) => {
  if (!(seconds > 0)) return 0;
  const share = seconds / 60 / goalMinutes;
  if (share < 0.25) return 1;
  if (share < 0.6) return 2;
  if (share < 1) return 3;
  return 4;
};

const Journal: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const books = useAppStore((s) => s.manager.books);
  const handleMode = useAppStore((s) => s.handleMode);
  const handleShelf = useAppStore((s) => s.handleShelf);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleDetailDialog = useAppStore((s) => s.handleDetailDialog);
  const isSearch = useAppStore((s) => s.manager.isSearch);
  const data = useJournalData(books);
  const notes = useRecentNotes(6);
  const [dailyGoal, setDailyGoal] = React.useState(readDailyGoal);
  const [yearlyGoal, setYearlyGoal] = React.useState(readYearlyGoal);
  const heatmapRef = React.useRef<HTMLDivElement>(null);
  // On narrow screens the heatmap scrolls; start at the latest weeks.
  React.useLayoutEffect(() => {
    const el = heatmapRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [data.heatmap]);

  React.useEffect(() => {
    handleMode("journal");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Search results are shown in the library list.
  React.useEffect(() => {
    if (isSearch) {
      handleMode("home");
      navigate("/manager/home");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearch]);

  const { books: records, covers } = useBookDetails([
    ...data.topBooks.map((b) => b.key),
    ...notes.map((n) => n.bookKey),
  ]);

  const lang = ReadingTimeUtil.getDateLocale(i18n.language);
  const duration = (seconds: number) => {
    const d = formatDuration(seconds);
    return `${d.value} ${t(d.unit)}`;
  };
  const go = (mode: string) => {
    handleShelf("");
    handleMode(mode);
    navigate(`/manager/${mode}`);
  };
  const showDetails = (book: BookModel) => {
    handleReadingBook(book);
    handleDetailDialog(true);
  };
  const editGoal = async (kind: "daily" | "yearly") => {
    const isDaily = kind === "daily";
    const input = await vexPromptAsync(
      t(isDaily ? "Daily reading goal (minutes)" : "Books to finish this year"),
      String(isDaily ? DEFAULT_DAILY_GOAL : DEFAULT_YEARLY_GOAL),
      String(isDaily ? dailyGoal : yearlyGoal)
    );
    const value = parseInt(String(input ?? ""), 10);
    if (!(value > 0)) return;
    if (isDaily && value <= 1440) {
      ConfigService.setReaderConfig("dailyReadingGoal", String(value));
      setDailyGoal(value);
    } else if (!isDaily && value <= 1000) {
      ConfigService.setReaderConfig("yearlyBookGoal", String(value));
      setYearlyGoal(value);
    }
  };

  const todayMinutes = Math.round(data.todaySeconds / 60);
  const year = new Date().getFullYear();
  const weekday = new Intl.DateTimeFormat(lang, { weekday: "short" });
  const longDay = new Intl.DateTimeFormat(lang, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const shortDay = new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const monthName = new Intl.DateTimeFormat(lang, { month: "short" });
  const parseKey = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  // This week's bars share a scale with the goal line.
  const weekMax = Math.max(
    dailyGoal,
    ...data.week.map((d) => Math.round(d.seconds / 60))
  );
  const weekSeconds = data.week.reduce((sum, d) => sum + d.seconds, 0);
  const daysMet = data.week.filter((d) => d.seconds / 60 >= dailyGoal).length;

  // A month label over the first week column of each month.
  const monthLabels = data.heatmap.map((column, index) => {
    const first = parseKey(column[0].key);
    const prev = index > 0 ? parseKey(data.heatmap[index - 1][0].key) : null;
    return !prev || prev.getMonth() !== first.getMonth()
      ? monthName.format(first)
      : "";
  });
  const heatmapDays = data.heatmap.flat().filter((c) => c.seconds > 0).length;
  const cellTitle = (cell: HeatmapCell) =>
    `${longDay.format(parseKey(cell.key))}: ${
      cell.seconds > 0 ? duration(cell.seconds) : t("No reading")
    }`;

  const hasReading = data.totalSeconds > 0;

  return (
    <div className="journal">
      <div className="journal__inner">
        <header className="journal__header">
          <p className="journal__eyebrow">{t("Journal")}</p>
          <h1 className="journal__title">{t("Your reading life")}</h1>
          <p className="journal__summary">
            {hasReading
              ? t("{{days}} reading days, {{time}} in all.", {
                  days: data.activeDays,
                  time: duration(data.totalSeconds),
                })
              : t("Open a book and your reading time will show up here.")}
          </p>
        </header>

        <SideContent>
          {/* Goals */}
          <section className="journal__goals" aria-label={t("Goals")}>
            <div className="journal-card journal-goal">
              <ProgressRing
                value={todayMinutes / dailyGoal}
                label={t("Daily goal")}
                size={88}
                strokeWidth={7}
              >
                <span className="journal-goal__ring-value">{todayMinutes}</span>
                <span className="journal-goal__ring-unit">{t("min")}</span>
              </ProgressRing>
              <div className="journal-goal__text">
                <h2 className="journal-goal__title">{t("Today")}</h2>
                <p className="journal-goal__sub">
                  {todayMinutes >= dailyGoal
                    ? t("Goal reached. Well read!")
                    : t("{{left}} of {{goal}} minutes to go", {
                        left: dailyGoal - todayMinutes,
                        goal: dailyGoal,
                      })}
                </p>
                <Button
                  variant="quiet"
                  size="sm"
                  icon="edit"
                  onClick={() => editGoal("daily")}
                >
                  {t("Daily goal")}: {dailyGoal} {t("min")}
                </Button>
              </div>
            </div>

            <div className="journal-card journal-goal">
              <ProgressRing
                value={data.finishedThisYear / yearlyGoal}
                label={t("Yearly goal")}
                size={88}
                strokeWidth={7}
              >
                <span className="journal-goal__ring-value">
                  {data.finishedThisYear}
                </span>
                <span className="journal-goal__ring-unit">/ {yearlyGoal}</span>
              </ProgressRing>
              <div className="journal-goal__text">
                <h2 className="journal-goal__title">
                  {t("{{year}} reading goal", { year })}
                </h2>
                <p className="journal-goal__sub">
                  {data.finishedThisYear >= yearlyGoal
                    ? t("Goal reached. Well read!")
                    : t("{{count}} books finished this year", {
                        count: data.finishedThisYear,
                      })}
                </p>
                <Button
                  variant="quiet"
                  size="sm"
                  icon="edit"
                  onClick={() => editGoal("yearly")}
                >
                  {t("Yearly goal")}: {yearlyGoal}
                </Button>
              </div>
            </div>

            <div className="journal-card journal-streak">
              <span className="journal-streak__icon" aria-hidden="true">
                <Icon name="flame" size={28} />
              </span>
              <div>
                <p className="journal-streak__value">
                  {t("{{count}} days", { count: data.current })}
                </p>
                <p className="journal-goal__sub">{t("Current streak")}</p>
                <p className="journal-streak__best">
                  {t("Longest: {{count}} days", { count: data.longest })}
                </p>
              </div>
            </div>
          </section>
        </SideContent>

        {/* Totals */}
        <section className="journal__stats" aria-label={t("Totals")}>
          <StatTile
            icon="clock"
            label={t("Time this year")}
            value={formatDuration(data.yearSeconds).value}
            unit={t(formatDuration(data.yearSeconds).unit)}
          />
          <StatTile
            icon="check"
            label={t("Books finished")}
            value={data.finishedCount}
            hint={t("of {{count}} in your library", {
              count: data.totalBooks,
            })}
          />
          <StatTile
            icon="journal"
            label={t("Reading days")}
            value={data.activeDays}
          />
          <StatTile
            icon="chart"
            label={t("Average reading day")}
            value={formatDuration(data.averageSeconds).value}
            unit={t(formatDuration(data.averageSeconds).unit)}
          />
        </section>

        <div className="journal__columns">
          {/* This week */}
          <section className="journal-card">
            <SectionHeader
              level={2}
              title={t("This week")}
              subtitle={t("{{time}} read, goal met on {{count}} days", {
                time: duration(weekSeconds),
                count: daysMet,
              })}
            />
            <div
              className="journal-week"
              style={
                {
                  "--goal-ratio": dailyGoal / weekMax,
                } as React.CSSProperties
              }
            >
              <div className="journal-week__goal" aria-hidden="true">
                <span>
                  {t("Goal")} {dailyGoal} {t("min")}
                </span>
              </div>
              {data.week.map((day, index) => {
                const minutes = Math.round(day.seconds / 60);
                const isToday = index === data.week.length - 1;
                return (
                  <div
                    key={day.key}
                    className={
                      "journal-week__day" +
                      (isToday ? " journal-week__day--today" : "")
                    }
                  >
                    <div className="journal-week__track">
                      <div
                        className={
                          "journal-week__bar" +
                          (minutes >= dailyGoal
                            ? " journal-week__bar--met"
                            : "")
                        }
                        style={{
                          height: `${Math.max(
                            minutes > 0 ? 3 : 0,
                            (minutes / weekMax) * 100
                          )}%`,
                        }}
                        role="img"
                        aria-label={`${longDay.format(day.date)}: ${
                          minutes > 0 ? duration(day.seconds) : t("No reading")
                        }`}
                        title={`${longDay.format(day.date)}: ${duration(
                          day.seconds
                        )}`}
                      />
                    </div>
                    <span className="journal-week__label">
                      {weekday.format(day.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
          <SideContent>
            {/* Most read */}
            <section className="journal-card">
              <SectionHeader level={2} title={t("Most read")} />
              {data.topBooks.length === 0 ? (
                <p className="journal__empty">{t("No reading time yet.")}</p>
              ) : (
                <ol className="journal-top">
                  {data.topBooks.map(({ key, seconds }, index) => {
                    const book = records[key];
                    if (!book) return null;
                    const share = seconds / data.topBooks[0].seconds;
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          className="journal-top__item"
                          onClick={() => showDetails(book)}
                        >
                          <span className="journal-top__rank">{index + 1}</span>
                          <BookCover
                            title={book.name}
                            author={book.author}
                            src={covers[key]}
                            width={36}
                          />
                          <span className="journal-top__text">
                            <span className="journal-top__name">
                              {book.name}
                            </span>
                            <span className="journal-top__meter">
                              <span style={{ width: `${share * 100}%` }} />
                            </span>
                          </span>
                          <span className="journal-top__time">
                            {duration(seconds)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </SideContent>
        </div>

        {/* The year */}
        <section className="journal-card">
          <SectionHeader
            level={2}
            title={t("The last twelve months")}
            subtitle={t("{{count}} reading days", { count: heatmapDays })}
          />
          <div className="journal-heatmap__scroll" ref={heatmapRef}>
            <div
              className="journal-heatmap"
              role="img"
              aria-label={t("{{count}} reading days", { count: heatmapDays })}
            >
              <div className="journal-heatmap__months" aria-hidden="true">
                {monthLabels.map((label, index) => (
                  <span key={index}>{label}</span>
                ))}
              </div>
              <div className="journal-heatmap__grid">
                {data.heatmap.map((column, index) => (
                  <div className="journal-heatmap__week" key={index}>
                    {column.map((cell) => (
                      <span
                        key={cell.key}
                        className={
                          "journal-heatmap__cell" +
                          (cell.inFuture
                            ? " journal-heatmap__cell--future"
                            : ` journal-heatmap__cell--l${level(
                                cell.seconds,
                                dailyGoal
                              )}`)
                        }
                        title={cell.inFuture ? undefined : cellTitle(cell)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="journal-heatmap__legend" aria-hidden="true">
            <span>{t("Less")}</span>
            {[0, 1, 2, 3, 4].map((l) => (
              <span
                key={l}
                className={`journal-heatmap__cell journal-heatmap__cell--l${l}`}
              />
            ))}
            <span>{t("Daily goal")}</span>
          </div>
        </section>

        {/* Notes */}
        <section>
          <SectionHeader
            level={2}
            title={t("Recent notes and highlights")}
            actionLabel={t("All notes")}
            onAction={() => go("note")}
          />
          {notes.length === 0 ? (
            <p className="journal__empty">
              {t("Highlight a passage while reading and it will appear here.")}
            </p>
          ) : (
            <ul className="journal-notes">
              {notes.map((note) => {
                const isNote = !!(note.notes && note.notes.trim());
                const book = records[note.bookKey];
                return (
                  <li key={note.key}>
                    <button
                      type="button"
                      className="journal-note"
                      onClick={() => go(isNote ? "note" : "highlight")}
                    >
                      <span className="journal-note__kind">
                        <Icon
                          name={isNote ? "note" : "highlighter"}
                          size={14}
                        />
                        {t(isNote ? "Note" : "Highlight")}
                      </span>
                      <blockquote className="journal-note__quote">
                        {note.text}
                      </blockquote>
                      {isNote && (
                        <p className="journal-note__comment">{note.notes}</p>
                      )}
                      <span className="journal-note__meta">
                        {book ? book.name : ""}
                        {note.date &&
                          ` · ${shortDay.format(
                            new Date(
                              note.date.year,
                              note.date.month - 1,
                              note.date.day
                            )
                          )}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="journal__footer">
          <button
            type="button"
            className="journal__footer-link"
            onClick={() => navigate("/manager/stats")}
          >
            {t("Detailed reading stats")}
            <Icon name="arrow-right" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Journal;
