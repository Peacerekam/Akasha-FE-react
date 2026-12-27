import {
  CategoryScale,
  Chart as ChartJS,
  LineElement,
  LinearScale,
  Plugin,
  PointElement,
  Tooltip,
} from "chart.js";

import { Line } from "react-chartjs-2";
import React from "react";

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip);

const TEXT_COLOR = "#e8eff0";

// vertical line at the hovered cycle
const crosshair: Plugin<"line"> = {
  id: "crosshair",
  beforeDatasetsDraw: ({ ctx, chartArea, tooltip }) => {
    if (!tooltip?.getActiveElements().length) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.beginPath();
    ctx.moveTo(tooltip.caretX, chartArea.top);
    ctx.lineTo(tooltip.caretX, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

export type UsageSeries = { name: string; color: string; rates: (number | null)[] };

type UsageChartProps = {
  cycles: string[];
  series: UsageSeries[];
  label: string; // for screen readers
};

export const UsageChart: React.FC<UsageChartProps> = ({ cycles, series, label }) => (
  <Line
    aria-label={label}
    role="img"
    plugins={[crosshair]}
    data={{
      labels: cycles,
      datasets: series.map(({ name, color, rates }) => ({
        label: name,
        data: rates.map((rate) => (rate === null ? null : rate * 100)),
        borderColor: color,
        backgroundColor: color,
        clip: 8, // the dots at 0% and 100% stay whole
        borderWidth: 2,
        borderJoinStyle: "round" as const,
        borderCapStyle: "round" as const,
        pointRadius: 2,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: color,
        // pointBorderColor: "#3a4648", // a faint halo, lighter than the background
        pointBorderWidth: 2,
      })),
    }}
    options={{
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: TEXT_COLOR },
          border: { color: "rgba(255, 255, 255, 0.25)" },
        },
        y: {
          min: 0,
          // room for the dots at 0% and 100%
          suggestedMax: 100,
          grid: { color: "rgba(255, 255, 255, 0.08)" },
          border: { display: false },
          ticks: { color: TEXT_COLOR, stepSize: 25, callback: (value) => `${value}%` },
        },
      },
      layout: { padding: { top: 8 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          usePointStyle: true,
          itemSort: (a, b) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0),
          callbacks: {
            title: ([item]) => (item ? `Version ${item.label}` : ""),
            label: (item) => ` ${(item.parsed.y ?? 0).toFixed(1)}%  ${item.dataset.label}`,
            labelColor: ({ dataset }) => {
              const color = dataset.borderColor as string;
              return { borderColor: color, backgroundColor: color, borderWidth: 2 };
            },
            labelPointStyle: () => ({ pointStyle: "line", rotation: 0 }),
          },
        },
      },
    }}
  />
);
