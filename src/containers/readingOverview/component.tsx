import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ConfigService } from "../../utils/core";
import {
  Button,
  IconButton,
  MiniCalendar,
  ProgressRing,
  StatTile,
} from "../../components/ui";
import { useAppStore } from "../../store/useAppStore";
import { vexPromptAsync } from "../../utils/ui/dialogs";
import { PHONE_QUERY, useMediaQuery } from "../../utils/hooks/useMediaQuery";
import { formatDuration, useHomeData } from "../home/useHomeData";
import "./readingOverview.css";

const DEFAULT_GOAL_MINUTES = 30;

/** Calendar, daily goal and reading totals: the side column on most pages. */
const ReadingOverview: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const books = useAppStore((s) => s.manager.books);
  const data = useHomeData(books);
  const [goal, setGoal] = React.useState(
    () =>
      parseInt(ConfigService.getReaderConfig("dailyReadingGoal") || "", 10) ||
      DEFAULT_GOAL_MINUTES
  );

  const editGoal = async () => {
    const input = await vexPromptAsync(
      t("Daily reading goal (minutes)"),
      String(DEFAULT_GOAL_MINUTES),
      String(goal)
    );
    const value = parseInt(String(input ?? ""), 10);
    if (value > 0 && value <= 1440) {
      ConfigService.setReaderConfig("dailyReadingGoal", String(value));
      setGoal(value);
    }
  };
  const today = formatDuration(data.todaySeconds);
  const week = formatDuration(data.weekSeconds);
  /** "3 books" without the number, which has its own place. */
  const unitFor = (text: string, count: number) =>
    t(text, { count }).replace(String(count), "").trim();
  const todayMinutes = Math.round(data.todaySeconds / 60);

  return (
    <aside className="overview__aside" aria-label={t("Reading overview")}>
      <section className="overview__panel">
        <MiniCalendar
          readingTime={data.daily}
          variant={isPhone ? "week" : "month"}
        />
      </section>

      <section className="overview__panel">
        <div className="overview__goal">
          <ProgressRing
            value={goal ? todayMinutes / goal : 0}
            label={t("Daily reading goal")}
            size={64}
          >
            {Math.min(999, todayMinutes)}
          </ProgressRing>
          <div className="overview__goal-text">
            <div className="overview__goal-title">{t("Daily goal")}</div>
            <div className="overview__goal-sub">
              {t("{{done}} of {{goal}} minutes", { done: todayMinutes, goal })}
            </div>
          </div>
          <IconButton icon="edit" size="sm" label={t("Change daily goal")} onClick={editGoal} />
        </div>
        <div className="overview__stats">
          <StatTile icon="clock" label={t("Today")} value={today.value} unit={t(today.unit)} />
          <StatTile icon="clock" label={t("Last 7 days")} value={week.value} unit={t(week.unit)} />
          <StatTile icon="flame" label={t("Streak")} value={data.streak} unit={unitFor("{{count}} days", data.streak)} />
          <StatTile icon="check" label={t("Finished")} value={data.finishedCount} unit={unitFor("{{count}} books", data.finishedCount)} />
        </div>
        <Button
          variant="quiet"
          size="sm"
          icon="chart"
          className="overview__stats-link"
          onClick={() => navigate("/manager/stats")}
        >
          {t("Reading Stats")}
        </Button>
      </section>
    </aside>
  );
};

export default ReadingOverview;
