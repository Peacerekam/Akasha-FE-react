import { ChartData, Chart as ChartJS, ChartOptions, registerables } from "chart.js";

import { Line } from "react-chartjs-2";

ChartJS.register(...registerables);

type LeaderboardChartProps = {
  data: ChartData<"line", any>;
  options: ChartOptions<"line">;
};

export const LeaderboardChart: React.FC<LeaderboardChartProps> = ({ data, options }) => (
  <Line data={data} options={options} />
);
