import { BarElement, Chart as ChartJS, LinearScale, Tooltip } from "chart.js";

import { Bar } from "react-chartjs-2";
import React, { useState } from "react";
import { MARK_ROW_HEIGHT, TimesMark, getMarksPlugin } from "./timesMarks";

ChartJS.register(LinearScale, BarElement, Tooltip);

const TEXT_COLOR = "#e8eff0";
const BAR_COLOR = "#5f97a5";
const FAST_BAR_COLOR = "#e9d7a6";
const TICK_STEP = 60; // seconds
const TRANSITION = { duration: 300, easing: "easeOutCubic" } as const;

export type TimesBin = {
  from: number; // seconds, not included
  to: number;
  profiles: number;
  label: string;
  details: string[]; // lines of the tooltip
  isOpen: boolean; // has all longer times too
  isFast: boolean; // fast enough for the better medal
};

type TimesChartProps = {
  bins: TimesBin[];
  marks: TimesMark[]; // the user's own times
  label: string; // for screen readers
};

export const TimesChart = React.memo<TimesChartProps>(({ bins, marks, label }) => {
  const [markRows, setMarkRows] = useState(0);
  // only read when the chart is created
  const [plugins] = useState(() => [getMarksPlugin(setMarkRows)]);
  const animation = matchMedia("(prefers-reduced-motion: reduce)").matches ? false : TRANSITION;
  return (
    <div className="sc-chart" style={{ "--mark-rows": markRows } as React.CSSProperties}>
      <Bar
        plugins={plugins}
        aria-label={label}
        role="img"
        data={{
          datasets: [
            {
              // null: minBarLength would draw a bar for 0 too
              data: bins.map(({ from, to, profiles }) => ({
                x: (from + to) / 2,
                y: profiles || null,
              })),
              backgroundColor: bins.map(({ isFast }) => (isFast ? FAST_BAR_COLOR : BAR_COLOR)),
              hoverBackgroundColor: "white",
              categoryPercentage: 1,
              barPercentage: 0.85,
              minBarLength: 1,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          animation,
          animations: { base: { duration: 0 } }, // the bars stay on the axis when it moves
          transitions: {
            active: { animation: { duration: 0 } },
            // more rows of marks make the chart higher, that would end the running transition
            resize: { animation: animation || { duration: 0 } },
          },
          interaction: { mode: "nearest", axis: "x", intersect: false },
          scales: {
            x: {
              type: "linear",
              min: 0,
              max: bins[bins.length - 1]?.to,
              offset: false,
              grid: { display: false },
              border: { color: "rgba(255, 255, 255, 0.25)" },
              // no tick at the end of a last bin that has all longer times
              afterBuildTicks: (axis) => {
                const count = Math.floor(axis.max / TICK_STEP) + 1;
                axis.ticks = Array.from({ length: count }, (_, i) => ({ value: i * TICK_STEP }));
              },
              ticks: {
                color: TEXT_COLOR,
                callback: (value) =>
                  bins.some((b) => b.isOpen && b.from === value) ? `${value}s+` : `${value}s`,
              },
            },
            y: {
              beginAtZero: true,
              grid: { color: "rgba(255, 255, 255, 0.08)" },
              border: { display: false },
              ticks: { color: TEXT_COLOR, precision: 0, maxTicksLimit: 6 },
            },
          },
          layout: { padding: { top: 8 + markRows * MARK_ROW_HEIGHT } },
          plugins: {
            legend: { display: false },
            timesMarks: { marks },
            tooltip: {
              animation: false,
              displayColors: false,
              callbacks: {
                title: ([item]) => (item ? bins[item.dataIndex].label : ""),
                label: (item) => bins[item.dataIndex].details,
              },
            },
          },
        }}
      />
    </div>
  );
});
TimesChart.displayName = "TimesChart";
