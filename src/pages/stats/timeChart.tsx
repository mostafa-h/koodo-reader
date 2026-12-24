import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPoint } from "../../utils/core/readingTimeUtil";

export type ChartKind = "bar" | "line";

/** About how many labels stand below the chart. */
const LABELS = 8;
const COLOUR = "var(--accent-light)";

const Hint = ({ active, payload }: any) => {
  const { t } = useTranslation();
  const point = active && payload?.[0]?.payload;
  if (!point) return null;
  return (
    <div className="stats-chart-hint">
      <div className="stats-chart-hint-title">{point.title}</div>
      <div>
        {point.minutes} {t("min")}
      </div>
    </div>
  );
};

/** Minutes per day, week or month. Its colours follow the theme by themselves. */
const TimeChart = ({
  points,
  kind,
}: {
  points: ChartPoint[];
  kind: ChartKind;
}) => {
  const fill = "stats-fill-" + useId().replace(/\W/g, "");
  const Chart = kind === "bar" ? BarChart : AreaChart;
  const data = points.map((point, index) => ({
    ...point,
    // Labels can be the same twice, as "3/15" a year apart.
    index,
    minutes: Math.round(point.seconds / 60),
  }));
  // Whole minutes at the side, also for a very short time.
  const most = Math.max(...data.map(({ minutes }) => minutes));
  const ticks = most > 0 && most < 4 ? most + 1 : 5;
  return (
    <div className="stats-chart">
      <ResponsiveContainer width="100%" height={220}>
        <Chart
          data={data}
          margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLOUR} stopOpacity={0.32} />
              <stop offset="70%" stopColor={COLOUR} stopOpacity={0.1} />
              <stop offset="100%" stopColor={COLOUR} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="var(--divider)"
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="index"
            tickFormatter={(index) => data[index]?.label ?? ""}
            interval={Math.max(Math.ceil(data.length / LABELS) - 1, 0)}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
          />
          <YAxis
            width={50}
            allowDecimals={false}
            tickCount={ticks}
            tickFormatter={(minutes) => `${minutes}m`}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
          />
          <Tooltip
            content={<Hint />}
            cursor={
              kind === "bar"
                ? { fill: "var(--input-bg)" }
                : { stroke: "var(--divider)" }
            }
            isAnimationActive={false}
          />
          {kind === "bar" ? (
            <Bar
              dataKey="minutes"
              fill={COLOUR}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          ) : (
            <Area
              dataKey="minutes"
              type="monotone"
              stroke={COLOUR}
              strokeWidth={2.5}
              fill={`url(#${fill})`}
              isAnimationActive={false}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
};

export default TimeChart;
